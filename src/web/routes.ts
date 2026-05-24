import type { Database } from "better-sqlite3";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { analyzePendingLinks, analyzeSingleLink, analyzeWeakLinks } from "../analyzer/analyzer.js";
import type { AppConfig } from "../config.js";
import { LinksRepository, type LinkFilters } from "../db/repositories/linksRepository.js";
import { importFromTelegram } from "../telegram/importer.js";
import { JobStore } from "./jobs.js";
import { renderIndexView } from "./views/index.js";
import { renderLinkDetailsView } from "./views/linkDetails.js";

interface ListQuery {
  q?: string;
  status?: string;
  category?: string;
  tag?: string;
  archived?: string;
  limit?: string;
  offset?: string;
  notice?: string;
}

interface IdParams {
  id: string;
}

interface JobParams {
  id: string;
}

function parseIntParam(value: string | undefined, fallback: number): number {
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) ? parsed : fallback;
}

function listFilters(query: ListQuery): LinkFilters {
  const archived = query.archived === "all"
    ? "all"
    : query.archived === "1" || query.archived === "true"
      ? "1"
      : "0";

  return {
    q: query.q,
    status: query.status,
    category: query.category,
    tag: query.tag,
    archived,
    limit: parseIntParam(query.limit, 100),
    offset: parseIntParam(query.offset, 0)
  };
}

function redirectWithNotice(reply: FastifyReply, path: string, notice: string): void {
  reply.redirect(`${path}${path.includes("?") ? "&" : "?"}notice=${encodeURIComponent(notice)}`);
}

function getId(params: IdParams): number {
  const id = Number.parseInt(params.id, 10);
  if (!Number.isInteger(id)) {
    throw new Error("Invalid link id");
  }

  return id;
}

export async function registerRoutes(app: FastifyInstance, config: AppConfig, db: Database): Promise<void> {
  const linksRepository = new LinksRepository(db);
  const jobs = new JobStore();

  app.get("/", async (request: FastifyRequest<{ Querystring: ListQuery }>, reply) => {
    const filters = listFilters(request.query);
    const links = linksRepository.list(filters);
    const categories = linksRepository.listCategories();

    reply.type("text/html").send(renderIndexView({
      links,
      categories,
      filters: {
        q: request.query.q,
        status: request.query.status ?? "all",
        category: request.query.category ?? "all",
        archived: request.query.archived ?? "0"
      },
      notice: request.query.notice
    }));
  });

  app.get("/links/:id", async (request: FastifyRequest<{ Params: IdParams; Querystring: { notice?: string } }>, reply) => {
    const link = linksRepository.getById(getId(request.params));
    if (!link) {
      reply.code(404).send({ error: "Link not found" });
      return;
    }

    reply.type("text/html").send(renderLinkDetailsView(link, request.query.notice));
  });

  app.post("/actions/import", async (_request, reply) => {
    try {
      const result = await importFromTelegram(config, db, { limit: 500 });
      redirectWithNotice(reply, "/", `Imported ${result.createdLinks} new links, ${result.duplicateLinks} duplicates`);
    } catch (error) {
      redirectWithNotice(reply, "/", error instanceof Error ? error.message : "Import failed");
    }
  });

  app.post("/actions/analyze-pending", async (_request, reply) => {
    try {
      const result = await analyzePendingLinks(config, db, { limit: 20 });
      redirectWithNotice(reply, "/", `Analyzed ${result.succeeded} links, ${result.failed} failed`);
    } catch (error) {
      redirectWithNotice(reply, "/", error instanceof Error ? error.message : "Analyze failed");
    }
  });

  app.post("/actions/analyze-weak", async (_request, reply) => {
    try {
      const result = await analyzeWeakLinks(config, db, { limit: 20 });
      redirectWithNotice(reply, "/", `Re-analyzed ${result.succeeded} weak links, ${result.failed} failed`);
    } catch (error) {
      redirectWithNotice(reply, "/", error instanceof Error ? error.message : "Re-analysis failed");
    }
  });

  app.post("/links/:id/analyze", async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    const id = getId(request.params);
    try {
      const succeeded = await analyzeSingleLink(config, db, id);
      redirectWithNotice(reply, `/links/${id}`, succeeded ? "Analysis saved" : "Analysis failed");
    } catch (error) {
      redirectWithNotice(reply, `/links/${id}`, error instanceof Error ? error.message : "Analysis failed");
    }
  });

  app.post("/links/:id/archive", async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    linksRepository.archive(getId(request.params));
    redirectWithNotice(reply, "/", "Link archived");
  });

  app.post("/links/:id/ignore", async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    linksRepository.ignore(getId(request.params));
    redirectWithNotice(reply, "/", "Link ignored");
  });

  app.get("/api/health", async () => ({
    ok: true,
    service: "telegram-saved-catalog"
  }));

  app.get("/api/links", async (request: FastifyRequest<{ Querystring: ListQuery }>) => {
    return linksRepository.list(listFilters(request.query));
  });

  app.get("/api/links/:id", async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    const link = linksRepository.getById(getId(request.params));
    if (!link) {
      reply.code(404);
      return { error: "Link not found" };
    }

    return link;
  });

  app.get("/api/jobs/:id", async (request: FastifyRequest<{ Params: JobParams }>, reply) => {
    const job = jobs.get(request.params.id);
    if (!job) {
      reply.code(404);
      return { error: "Job not found" };
    }

    return job;
  });

  app.post("/api/import", async () => jobs.start("import", async (job) => importFromTelegram(config, db, {
    limit: 500,
    onProgress: (event) => job.progress(event.message, event.current, event.total)
  })));

  app.post("/api/analyze-pending", async () => jobs.start("analyze-pending", async (job) => analyzePendingLinks(config, db, {
    limit: 20,
    onProgress: (event) => job.progress(event.message, event.current, event.total)
  })));

  app.post("/api/analyze-weak", async () => jobs.start("analyze-weak", async (job) => analyzeWeakLinks(config, db, {
    limit: 20,
    onProgress: (event) => job.progress(event.message, event.current, event.total)
  })));

  app.post("/api/links/:id/analyze", async (request: FastifyRequest<{ Params: IdParams }>) => {
    const id = getId(request.params);
    return jobs.start("analyze-link", async (job) => {
      job.progress(`Analyzing link ${id}`, 0, 1);
      const succeeded = await analyzeSingleLink(config, db, id);
      job.progress(succeeded ? `Analyzed link ${id}` : `Analysis failed for link ${id}`, 1, 1);
      return { attempted: 1, succeeded: succeeded ? 1 : 0, failed: succeeded ? 0 : 1 };
    });
  });

  app.post("/api/links/:id/archive", async (request: FastifyRequest<{ Params: IdParams }>) => {
    linksRepository.archive(getId(request.params));
    return { ok: true };
  });

  app.post("/api/links/:id/ignore", async (request: FastifyRequest<{ Params: IdParams }>) => {
    linksRepository.ignore(getId(request.params));
    return { ok: true };
  });
}
