import type { Database } from "better-sqlite3";
import { LINK_STATUSES, type LinkListItem, type LinkRecord, type LinkStatus } from "../schema.js";

export interface CreateLinkInput {
  telegramMessageId: number;
  originalUrl: string;
  normalizedUrl: string;
  platform: string;
}

export interface LinkFilters {
  q?: string;
  status?: string;
  category?: string;
  tag?: string;
  archived?: "0" | "1" | "all";
  limit?: number;
  offset?: number;
}

export interface PendingAnalysisLink {
  id: number;
  originalUrl: string;
  url: string;
  telegramText: string | null;
  title: string | null;
  description: string | null;
  author: string | null;
  thumbnailUrl: string | null;
}

export interface LinkMetadataInput {
  title?: string | null;
  description?: string | null;
  author?: string | null;
  thumbnailUrl?: string | null;
}

export class LinksRepository {
  constructor(private readonly db: Database) {}

  createIfMissing(input: CreateLinkInput): { created: boolean; link: LinkRecord } {
    const result = this.db.prepare(`
      insert or ignore into links (telegram_message_id, original_url, normalized_url, platform)
      values (@telegramMessageId, @originalUrl, @normalizedUrl, @platform)
    `).run(input);

    const link = this.getByNormalizedUrl(input.normalizedUrl);
    if (!link) {
      throw new Error(`Failed to read link ${input.normalizedUrl} after insert`);
    }

    return {
      created: result.changes > 0,
      link
    };
  }

  getByNormalizedUrl(normalizedUrl: string): LinkRecord | undefined {
    return this.db.prepare(`
      select * from links where normalized_url = ?
    `).get(normalizedUrl) as LinkRecord | undefined;
  }

  getById(id: number): LinkListItem | undefined {
    return this.db.prepare(this.baseSelectSql("where l.id = @id")).get({ id }) as LinkListItem | undefined;
  }

  list(filters: LinkFilters): LinkListItem[] {
    const clauses: string[] = [];
    const params: Record<string, string | number> = {};

    if (filters.archived === "all") {
      // Include all archived states.
    } else if (filters.archived === "1") {
      clauses.push("l.is_archived = 1");
    } else {
      clauses.push("l.is_archived = 0");
    }

    if (filters.status && filters.status !== "all" && LINK_STATUSES.includes(filters.status as LinkStatus)) {
      clauses.push("l.status = @status");
      params.status = filters.status;
    }

    if (filters.category && filters.category !== "all") {
      clauses.push("la.category = @category");
      params.category = filters.category;
    }

    if (filters.tag) {
      clauses.push("la.tags_json like @tag");
      params.tag = `%${filters.tag}%`;
    }

    if (filters.q) {
      clauses.push(`(
        l.original_url like @q
        or l.title like @q
        or l.description like @q
        or tm.text like @q
        or la.summary like @q
        or la.detailed_summary like @q
        or la.category like @q
        or la.tags_json like @q
      )`);
      params.q = `%${filters.q}%`;
    }

    const whereSql = clauses.length > 0 ? `where ${clauses.join(" and ")}` : "";
    const limit = Math.min(Math.max(filters.limit ?? 100, 1), 500);
    const offset = Math.max(filters.offset ?? 0, 0);

    params.limit = limit;
    params.offset = offset;

    // TODO: Replace LIKE search with FTS5 when the local catalog grows large enough.
    return this.db.prepare(`
      ${this.baseSelectSql(whereSql)}
      order by coalesce(tm.message_date, l.created_at) desc, l.id desc
      limit @limit offset @offset
    `).all(params) as LinkListItem[];
  }

  listCategories(): string[] {
    const rows = this.db.prepare(`
      select distinct category
      from link_analysis
      where category is not null and category != ''
      order by category collate nocase asc
    `).all() as Array<{ category: string }>;

    return rows.map((row) => row.category);
  }

  getPendingForAnalysis(limit: number): PendingAnalysisLink[] {
    return this.db.prepare(`
      select
        l.id,
        l.original_url as originalUrl,
        l.normalized_url as url,
        tm.text as telegramText,
        l.title,
        l.description,
        l.author,
        l.thumbnail_url as thumbnailUrl
      from links l
      left join telegram_messages tm on tm.telegram_message_id = l.telegram_message_id
      where l.is_archived = 0
        and l.status in ('new', 'pending_analysis')
      order by l.created_at asc, l.id asc
      limit ?
    `).all(Math.min(Math.max(limit, 1), 100)) as PendingAnalysisLink[];
  }

  getWeakForAnalysis(limit: number): PendingAnalysisLink[] {
    return this.db.prepare(`
      select
        l.id,
        l.original_url as originalUrl,
        l.normalized_url as url,
        tm.text as telegramText,
        l.title,
        l.description,
        l.author,
        l.thumbnail_url as thumbnailUrl
      from links l
      left join telegram_messages tm on tm.telegram_message_id = l.telegram_message_id
      left join link_analysis la on la.link_id = l.id
      where l.is_archived = 0
        and l.status = 'analyzed'
        and (
          coalesce(la.score, 0) <= 1
          or lower(coalesce(la.category, '')) in ('unknown', 'невідомий', 'невизначено', 'невідомо')
          or la.summary like '%Недостатньо інформації%'
          or la.summary like '%недостатньо інформації%'
        )
      order by la.analyzed_at asc, l.id asc
      limit ?
    `).all(Math.min(Math.max(limit, 1), 100)) as PendingAnalysisLink[];
  }

  getForAnalysis(id: number): PendingAnalysisLink | undefined {
    return this.db.prepare(`
      select
        l.id,
        l.original_url as originalUrl,
        l.normalized_url as url,
        tm.text as telegramText,
        l.title,
        l.description,
        l.author,
        l.thumbnail_url as thumbnailUrl
      from links l
      left join telegram_messages tm on tm.telegram_message_id = l.telegram_message_id
      where l.id = ?
    `).get(id) as PendingAnalysisLink | undefined;
  }

  updateMetadata(id: number, metadata: LinkMetadataInput): void {
    this.db.prepare(`
      update links
      set
        title = coalesce(@title, title),
        description = coalesce(@description, description),
        author = coalesce(@author, author),
        thumbnail_url = coalesce(@thumbnailUrl, thumbnail_url),
        updated_at = current_timestamp
      where id = @id
    `).run({
      id,
      title: metadata.title ?? null,
      description: metadata.description ?? null,
      author: metadata.author ?? null,
      thumbnailUrl: metadata.thumbnailUrl ?? null
    });
  }

  updateStatus(id: number, status: LinkStatus): void {
    this.db.prepare(`
      update links
      set status = ?, updated_at = current_timestamp
      where id = ?
    `).run(status, id);
  }

  archive(id: number): void {
    this.db.prepare(`
      update links
      set is_archived = 1, updated_at = current_timestamp
      where id = ?
    `).run(id);
  }

  ignore(id: number): void {
    this.db.prepare(`
      update links
      set status = 'ignored', updated_at = current_timestamp
      where id = ?
    `).run(id);
  }

  private baseSelectSql(whereSql: string): string {
    return `
      select
        l.*,
        tm.text as telegram_text,
        tm.message_date,
        la.summary,
        la.detailed_summary,
        la.category,
        la.tags_json,
        la.action_items_json,
        la.score,
        la.language,
        la.content_type,
        la.model,
        la.raw_response_json,
        la.analyzed_at
      from links l
      left join telegram_messages tm on tm.telegram_message_id = l.telegram_message_id
      left join link_analysis la on la.link_id = l.id
      ${whereSql}
    `;
  }
}
