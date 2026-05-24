import type { LinkListItem } from "../../db/schema.js";
import { formatDateTime } from "../../utils/dates.js";
import { parseJsonArray } from "../../utils/json.js";
import { escapeHtml, renderLayout } from "./layout.js";

function renderArrayItems(json: string | null): string {
  const items = parseJsonArray(json);
  if (items.length === 0) {
    return "";
  }

  return `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
}

export function renderLinkDetailsView(link: LinkListItem, notice?: string): string {
  const noticeHtml = notice ? `<div class="notice">${escapeHtml(notice)}</div>` : "";
  const thumbnail = link.thumbnail_url
    ? `<img class="details-thumb" src="${escapeHtml(link.thumbnail_url)}" alt="TikTok thumbnail" loading="lazy">`
    : "";
  const rawJson = link.raw_response_json
    ? `<h2>Raw AI JSON</h2><pre>${escapeHtml(link.raw_response_json)}</pre>`
    : "";

  const content = `
    <header>
      <div>
        <h1>Link details</h1>
        <div><a href="/">Back to catalog</a></div>
      </div>
      <div class="actions">
        <form method="post" action="/links/${link.id}/analyze"><button type="submit" class="primary">Re-analyze</button></form>
        <form method="post" action="/links/${link.id}/archive"><button type="submit">Archive</button></form>
        <form method="post" action="/links/${link.id}/ignore"><button type="submit" class="danger">Ignore</button></form>
      </div>
    </header>

    ${noticeHtml}

    <dl class="details-grid">
      <dt>Status</dt><dd><span class="status">${escapeHtml(link.status)}</span></dd>
      <dt>Original URL</dt><dd><a href="${escapeHtml(link.original_url)}" target="_blank" rel="noreferrer">${escapeHtml(link.original_url)}</a></dd>
      <dt>Normalized URL</dt><dd>${escapeHtml(link.normalized_url)}</dd>
      <dt>Saved/imported date</dt><dd>${escapeHtml(formatDateTime(link.message_date ?? link.created_at))}</dd>
      <dt>Telegram text</dt><dd>${escapeHtml(link.telegram_text ?? "")}</dd>
      <dt>Title</dt><dd>${escapeHtml(link.title ?? "")}</dd>
      <dt>Description</dt><dd>${escapeHtml(link.description ?? "")}</dd>
      <dt>Author</dt><dd>${escapeHtml(link.author ?? "")}</dd>
      <dt>Thumbnail</dt><dd>${thumbnail}${link.thumbnail_url ? `<div><a href="${escapeHtml(link.thumbnail_url)}" target="_blank" rel="noreferrer">Open thumbnail</a></div>` : ""}</dd>
      <dt>Summary</dt><dd>${escapeHtml(link.summary ?? "")}</dd>
      <dt>Detailed summary</dt><dd>${escapeHtml(link.detailed_summary ?? "")}</dd>
      <dt>Category</dt><dd>${escapeHtml(link.category ?? "")}</dd>
      <dt>Tags</dt><dd>${renderArrayItems(link.tags_json)}</dd>
      <dt>Score</dt><dd>${escapeHtml(link.score ?? "")}</dd>
      <dt>Language</dt><dd>${escapeHtml(link.language ?? "")}</dd>
      <dt>Content type</dt><dd>${escapeHtml(link.content_type ?? "")}</dd>
      <dt>Action items</dt><dd>${renderArrayItems(link.action_items_json)}</dd>
      <dt>Model</dt><dd>${escapeHtml(link.model ?? "")}</dd>
      <dt>Analyzed at</dt><dd>${escapeHtml(formatDateTime(link.analyzed_at))}</dd>
    </dl>

    ${rawJson}
  `;

  return renderLayout("Link details", content);
}
