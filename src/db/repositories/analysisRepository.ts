import type { Database } from "better-sqlite3";
import type { LinkAnalysisResult } from "../../analyzer/types.js";
import { safeJsonStringify } from "../../utils/json.js";

export class AnalysisRepository {
  constructor(private readonly db: Database) {}

  upsertSuccess(linkId: number, model: string, result: LinkAnalysisResult): void {
    this.db.prepare(`
      insert into link_analysis (
        link_id,
        summary,
        detailed_summary,
        category,
        tags_json,
        action_items_json,
        score,
        language,
        content_type,
        model,
        raw_response_json,
        analyzed_at
      )
      values (
        @linkId,
        @summary,
        @detailedSummary,
        @category,
        @tagsJson,
        @actionItemsJson,
        @score,
        @language,
        @contentType,
        @model,
        @rawResponseJson,
        current_timestamp
      )
      on conflict(link_id) do update set
        summary = excluded.summary,
        detailed_summary = excluded.detailed_summary,
        category = excluded.category,
        tags_json = excluded.tags_json,
        action_items_json = excluded.action_items_json,
        score = excluded.score,
        language = excluded.language,
        content_type = excluded.content_type,
        model = excluded.model,
        raw_response_json = excluded.raw_response_json,
        analyzed_at = current_timestamp
    `).run({
      linkId,
      summary: result.summary,
      detailedSummary: result.detailedSummary,
      category: result.category,
      tagsJson: safeJsonStringify(result.tags),
      actionItemsJson: safeJsonStringify(result.actionItems),
      score: result.score,
      language: result.language,
      contentType: result.contentType,
      model,
      rawResponseJson: safeJsonStringify(result.rawResponse)
    });
  }

  saveFailure(linkId: number, model: string, rawResponse: unknown): void {
    this.db.prepare(`
      insert into link_analysis (link_id, model, raw_response_json, analyzed_at)
      values (@linkId, @model, @rawResponseJson, current_timestamp)
      on conflict(link_id) do update set
        model = excluded.model,
        raw_response_json = excluded.raw_response_json,
        analyzed_at = current_timestamp
    `).run({
      linkId,
      model,
      rawResponseJson: rawResponse === undefined ? null : safeJsonStringify(rawResponse)
    });
  }
}
