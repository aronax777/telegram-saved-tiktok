import type { Database } from "better-sqlite3";
import type { AppConfig } from "../config.js";
import { AnalysisRepository } from "../db/repositories/analysisRepository.js";
import { LinksRepository, type PendingAnalysisLink } from "../db/repositories/linksRepository.js";
import { enrichTikTokMetadata } from "../telegram/tiktokMetadata.js";
import { logger } from "../utils/logger.js";
import { AnalysisProviderError, OllamaProvider } from "./ollamaProvider.js";
import type { AnalysisProvider, LinkAnalysisInput } from "./types.js";

export interface AnalyzeResult {
  attempted: number;
  succeeded: number;
  failed: number;
}

export interface AnalyzeProgressEvent {
  message: string;
  current?: number;
  total?: number;
  linkId?: number;
}

interface AnalyzeOptions {
  limit?: number;
  onProgress?: (event: AnalyzeProgressEvent) => void;
}

function createProvider(config: AppConfig): AnalysisProvider {
  if (config.aiProvider !== "ollama") {
    throw new Error("Only AI_PROVIDER=ollama is supported in v1");
  }

  return new OllamaProvider(config);
}

function rawResponseFromError(error: unknown): unknown {
  if (error instanceof AnalysisProviderError) {
    return error.rawResponse;
  }

  return undefined;
}

async function analyzeLink(
  link: PendingAnalysisLink,
  provider: AnalysisProvider,
  linksRepository: LinksRepository,
  analysisRepository: AnalysisRepository,
  onProgress?: (event: AnalyzeProgressEvent) => void,
  progressState?: { current: number; total: number }
): Promise<boolean> {
  linksRepository.updateStatus(link.id, "pending_analysis");
  onProgress?.({
    message: `Analyzing link ${link.id}`,
    current: progressState?.current,
    total: progressState?.total,
    linkId: link.id
  });

  try {
    const input = await enrichInputMetadata(link, linksRepository);
    const analysis = await provider.analyze(input);
    analysisRepository.upsertSuccess(input.id, provider.model, analysis);
    linksRepository.updateStatus(input.id, "analyzed");
    onProgress?.({
      message: `Analyzed link ${input.id}: ${analysis.category}, score ${analysis.score}`,
      current: progressState?.current,
      total: progressState?.total,
      linkId: input.id
    });
    return true;
  } catch (error) {
    logger.warn(`Analysis failed for link ${link.id}`, error instanceof Error ? error.message : error);
    analysisRepository.saveFailure(link.id, provider.model, rawResponseFromError(error));
    linksRepository.updateStatus(link.id, "analysis_failed");
    onProgress?.({
      message: `Analysis failed for link ${link.id}`,
      current: progressState?.current,
      total: progressState?.total,
      linkId: link.id
    });
    return false;
  }
}

async function enrichInputMetadata(
  link: PendingAnalysisLink,
  linksRepository: LinksRepository
): Promise<LinkAnalysisInput> {
  if ((link.title || link.description || link.author) && link.thumbnailUrl) {
    return {
      id: link.id,
      url: link.url,
      telegramText: link.telegramText,
      title: link.title,
      description: link.description,
      author: link.author
    };
  }

  const metadata = await enrichTikTokMetadata(link.originalUrl);
  if (!metadata) {
    return {
      id: link.id,
      url: link.url,
      telegramText: link.telegramText,
      title: link.title,
      description: link.description,
      author: link.author
    };
  }

  linksRepository.updateMetadata(link.id, metadata);

  return {
    id: link.id,
    url: metadata.resolvedUrl ?? link.url,
    telegramText: link.telegramText,
    title: metadata.title ?? link.title,
    description: metadata.description ?? link.description,
    author: metadata.author ?? link.author
  };
}

export async function analyzePendingLinks(
  config: AppConfig,
  db: Database,
  options: AnalyzeOptions = {}
): Promise<AnalyzeResult> {
  const provider = createProvider(config);
  const linksRepository = new LinksRepository(db);
  const analysisRepository = new AnalysisRepository(db);
  const links = linksRepository.getPendingForAnalysis(options.limit ?? 20);
  const result: AnalyzeResult = {
    attempted: links.length,
    succeeded: 0,
    failed: 0
  };
  options.onProgress?.({ message: `Found ${links.length} pending links`, current: 0, total: links.length });

  for (const [index, link] of links.entries()) {
    const current = index + 1;
    const succeeded = await analyzeLink(link, provider, linksRepository, analysisRepository, options.onProgress, {
      current,
      total: links.length
    });
    if (succeeded) {
      result.succeeded += 1;
    } else {
      result.failed += 1;
    }
  }

  return result;
}

export async function analyzeWeakLinks(
  config: AppConfig,
  db: Database,
  options: AnalyzeOptions = {}
): Promise<AnalyzeResult> {
  const provider = createProvider(config);
  const linksRepository = new LinksRepository(db);
  const analysisRepository = new AnalysisRepository(db);
  const links = linksRepository.getWeakForAnalysis(options.limit ?? 20);
  const result: AnalyzeResult = {
    attempted: links.length,
    succeeded: 0,
    failed: 0
  };
  options.onProgress?.({ message: `Found ${links.length} weak analyses`, current: 0, total: links.length });

  for (const [index, link] of links.entries()) {
    const current = index + 1;
    const succeeded = await analyzeLink(link, provider, linksRepository, analysisRepository, options.onProgress, {
      current,
      total: links.length
    });
    if (succeeded) {
      result.succeeded += 1;
    } else {
      result.failed += 1;
    }
  }

  return result;
}

export async function analyzeSingleLink(config: AppConfig, db: Database, id: number): Promise<boolean> {
  const provider = createProvider(config);
  const linksRepository = new LinksRepository(db);
  const analysisRepository = new AnalysisRepository(db);
  const link = linksRepository.getForAnalysis(id);

  if (!link) {
    throw new Error(`Link ${id} not found`);
  }

  return analyzeLink(link, provider, linksRepository, analysisRepository);
}
