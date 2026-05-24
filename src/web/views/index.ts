import { LINK_STATUSES, type LinkListItem, type LinkStatus } from "../../db/schema.js";
import { formatDateTime } from "../../utils/dates.js";
import { parseJsonArray } from "../../utils/json.js";
import { escapeHtml, renderLayout } from "./layout.js";

export interface IndexViewInput {
  links: LinkListItem[];
  categories: string[];
  filters: {
    q?: string;
    status?: string;
    category?: string;
    archived?: string;
  };
  notice?: string;
}

function option(value: string, label: string, selectedValue: string | undefined): string {
  return `<option value="${escapeHtml(value)}"${selectedValue === value ? " selected" : ""}>${escapeHtml(label)}</option>`;
}

function compactUrl(value: string): string {
  try {
    const url = new URL(value);
    return `${url.hostname}${url.pathname}`;
  } catch {
    return value;
  }
}

function shortText(value: string | null | undefined, maxLength: number): string {
  const normalized = (value ?? "").replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, Math.max(0, maxLength - 1)).trimEnd()}...`;
}

function rowTitle(link: LinkListItem): string {
  return shortText(link.summary, 150) || shortText(link.title, 120) || compactUrl(link.original_url);
}

function rowContext(link: LinkListItem): string {
  const title = shortText(link.title, 220);
  if (title && title !== rowTitle(link)) {
    return title;
  }

  return shortText(link.detailed_summary, 180) || "No extra context yet.";
}

function renderTags(tagsJson: string | null, limit = 4): string {
  const tags = parseJsonArray(tagsJson).slice(0, limit);
  if (tags.length === 0) {
    return "";
  }

  return tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("");
}

function renderThumbnail(link: LinkListItem, className = "thumb"): string {
  if (!link.thumbnail_url) {
    return `<div class="thumb-placeholder">No image</div>`;
  }

  return `<img class="${className}" src="${escapeHtml(link.thumbnail_url)}" alt="TikTok thumbnail" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'thumb-placeholder',textContent:'No image'}))">`;
}

function renderScore(score: number | null): string {
  return `<span class="score">${escapeHtml(score ?? "-")}</span>`;
}

function renderStatus(status: string): string {
  return `<span class="status ${escapeHtml(status)}">${escapeHtml(status)}</span>`;
}

function renderActionButton(label: string, action: string, className = "icon-button", title = label): string {
  return `<form class="inline-form" method="post" action="${escapeHtml(action)}" data-async-action>
    <button class="${escapeHtml(className)}" type="submit" title="${escapeHtml(title)}">${escapeHtml(label)}</button>
  </form>`;
}

function renderLinkRow(link: LinkListItem, selected: boolean): string {
  return `<div class="bookmark-row${selected ? " selected" : ""}" role="button" tabindex="0" data-link-row data-link-id="${link.id}">
    <span class="select-box" aria-hidden="true"></span>
    <span>${renderThumbnail(link)}</span>
    <span class="item-main">
      <a class="item-title" href="/links/${link.id}" data-link-open>${escapeHtml(rowTitle(link))}</a>
      <span class="summary">${escapeHtml(rowContext(link))}</span>
      <span class="item-meta">
        <span>${escapeHtml(link.category ?? "Uncategorized")}</span>
        <span>·</span>
        <span>${escapeHtml(formatDateTime(link.message_date ?? link.created_at))}</span>
        ${renderStatus(link.status)}
        ${renderScore(link.score)}
      </span>
      <span class="tags">${renderTags(link.tags_json, 3)}</span>
      <span class="url-line mobile-only">${escapeHtml(compactUrl(link.original_url))}</span>
    </span>
    <span class="row-actions">
      <a class="icon-button" href="${escapeHtml(link.original_url)}" target="_blank" rel="noreferrer" title="Open TikTok" data-link-open>↗</a>
      ${renderActionButton("↻", `/links/${link.id}/analyze`, "icon-button", "Re-analyze")}
    </span>
  </div>`;
}

function countsByStatus(links: LinkListItem[]): Record<LinkStatus | "all", number> {
  const counts: Record<LinkStatus | "all", number> = {
    all: links.length,
    new: 0,
    pending_analysis: 0,
    analyzed: 0,
    analysis_failed: 0,
    ignored: 0
  };

  for (const link of links) {
    counts[link.status] += 1;
  }

  return counts;
}

function statusFilterLabel(status: LinkStatus | "all"): string {
  switch (status) {
    case "all":
      return "All";
    case "new":
      return "New";
    case "pending_analysis":
      return "Pending analysis";
    case "analyzed":
      return "Analyzed";
    case "analysis_failed":
      return "Analysis failed";
    case "ignored":
      return "Ignored";
  }
}

function renderStatusFilters(selected: string | undefined, counts: Record<LinkStatus | "all", number>): string {
  const statuses: Array<LinkStatus | "all"> = ["all", ...LINK_STATUSES];
  const selectedStatus = selected ?? "all";

  return statuses.map((status) => `
    <button class="status-filter${selectedStatus === status ? " active" : ""}" type="submit" name="status" value="${escapeHtml(status)}">
      <span class="status-left"><span class="status-dot ${escapeHtml(status)}"></span>${escapeHtml(statusFilterLabel(status))}</span>
      <span class="count">${counts[status]}</span>
    </button>
  `).join("");
}

function renderInspector(link: LinkListItem | undefined): string {
  if (!link) {
    return `<aside class="inspector" data-inspector>
      <div class="inspector-head"><div class="inspector-title">Details</div></div>
      <div class="inspector-placeholder">Select a bookmark</div>
    </aside>`;
  }

  return `<aside class="inspector" data-inspector>
    ${renderInspectorInner(link)}
  </aside>`;
}

function renderInspectorInner(link: LinkListItem): string {
  const title = rowTitle(link);
  const caption = shortText(link.title, 600);
  const detailedSummary = shortText(link.detailed_summary, 700);
  const actionItems = parseJsonArray(link.action_items_json);

  return `
    <div class="inspector-head">
      <div class="inspector-title">Details</div>
      <a class="icon-button" href="/links/${link.id}" title="Open details">Full</a>
    </div>
    ${link.thumbnail_url ? renderThumbnail(link, "inspector-thumb") : `<div class="inspector-placeholder">No thumbnail</div>`}
    <div class="inspector-actions">
      <a class="button primary" href="${escapeHtml(link.original_url)}" target="_blank" rel="noreferrer">Open TikTok</a>
      ${renderActionButton("Re-analyze", `/links/${link.id}/analyze`, "button", "Re-analyze")}
      ${renderActionButton("Archive", `/links/${link.id}/archive`, "button", "Archive")}
    </div>
    <div class="detail-grid">
      <div class="detail-block">
        <div class="detail-label">Status</div>
        <div class="detail-value">${renderStatus(link.status)}</div>
      </div>
      <div class="detail-block">
        <div class="detail-label">Score</div>
        <div class="detail-value">${renderScore(link.score)} / 10</div>
      </div>
    </div>
    <div class="detail-block">
      <div class="detail-label">Summary</div>
      <div class="detail-value inspector-title-text">${escapeHtml(title)}</div>
    </div>
    <div class="detail-block">
      <div class="detail-label">Category</div>
      <div class="detail-value">${escapeHtml(link.category ?? "Uncategorized")}</div>
    </div>
    <div class="detail-block">
      <div class="detail-label">Tags</div>
      <div class="tags">${renderTags(link.tags_json, 10)}</div>
    </div>
    ${actionItems.length > 0 ? `<div class="detail-block">
      <div class="detail-label">Action items</div>
      <div class="detail-value action-items">${actionItems.map((item) => `<div>${escapeHtml(item)}</div>`).join("")}</div>
    </div>` : ""}
    <div class="detail-block">
      <div class="detail-label">Original URL</div>
      <div class="detail-value"><a href="${escapeHtml(link.original_url)}" target="_blank" rel="noreferrer">${escapeHtml(compactUrl(link.original_url))}</a></div>
    </div>
    <div class="detail-block">
      <div class="detail-label">Saved via Telegram</div>
      <div class="detail-value">${escapeHtml(formatDateTime(link.message_date ?? link.created_at))}</div>
    </div>
    <div class="detail-block">
      <div class="detail-label">Author</div>
      <div class="detail-value">${escapeHtml(link.author ?? "")}</div>
    </div>
    ${caption ? `<details class="raw-block">
      <summary>TikTok caption</summary>
      <pre>${escapeHtml(caption)}</pre>
    </details>` : ""}
    ${detailedSummary ? `<details class="raw-block">
      <summary>Detailed summary</summary>
      <pre>${escapeHtml(detailedSummary)}</pre>
    </details>` : ""}
    <details class="raw-block">
      <summary>Raw AI response</summary>
      <pre>${escapeHtml(link.raw_response_json ?? "{}")}</pre>
    </details>
  `;
}

function renderClientScript(): string {
  return `<script>
    const state = {
      polling: null,
      selectedId: Number(document.querySelector('[data-link-row]')?.dataset.linkId || 0)
    };

    const els = {
      panel: document.querySelector('[data-job-panel]'),
      title: document.querySelector('[data-job-title]'),
      message: document.querySelector('[data-job-message]'),
      ring: document.querySelector('[data-job-ring]'),
      ringText: document.querySelector('[data-job-ring-text]'),
      bar: document.querySelector('[data-job-bar]'),
      log: document.querySelector('[data-job-log]'),
      list: document.querySelector('[data-links-list]'),
      tableWrap: document.querySelector('[data-table-wrap]'),
      empty: document.querySelector('[data-empty]'),
      filters: document.querySelector('[data-filters]'),
      inspector: document.querySelector('[data-inspector]')
    };

    function escapeHtml(value) {
      return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
    }

    function parseArray(value) {
      if (!value) return [];
      try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : [];
      } catch {
        return [];
      }
    }

    function compactUrl(value) {
      try {
        const url = new URL(value);
        return url.hostname + url.pathname;
      } catch {
        return value;
      }
    }

    function shortText(value, maxLength) {
      const normalized = String(value || '').replace(/\\s+/g, ' ').trim();
      if (normalized.length <= maxLength) return normalized;
      return normalized.slice(0, Math.max(0, maxLength - 1)).trimEnd() + '...';
    }

    function formatDate(value) {
      if (!value) return '';
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
    }

    function renderTags(tagsJson, limit = 6) {
      return parseArray(tagsJson).slice(0, limit).map((tag) => '<span class="tag">' + escapeHtml(tag) + '</span>').join('');
    }

    function renderThumbnail(link, className = 'thumb') {
      if (!link.thumbnail_url) return '<div class="thumb-placeholder">No image</div>';
      return '<img class="' + className + '" src="' + escapeHtml(link.thumbnail_url) + '" alt="TikTok thumbnail" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement(\\'div\\'),{className:\\'thumb-placeholder\\',textContent:\\'No image\\'}))">';
    }

    function renderScore(score) {
      return '<span class="score">' + escapeHtml(score ?? '-') + '</span>';
    }

    function renderStatus(status) {
      return '<span class="status ' + escapeHtml(status) + '">' + escapeHtml(status) + '</span>';
    }

    function rowTitle(link) {
      return shortText(link.summary, 150) || shortText(link.title, 120) || compactUrl(link.original_url);
    }

    function rowContext(link) {
      const title = shortText(link.title, 220);
      if (title && title !== rowTitle(link)) return title;
      return shortText(link.detailed_summary, 180) || 'No extra context yet.';
    }

    function actionButton(label, action, className = 'icon-button', title = label) {
      return '<form class="inline-form" method="post" action="' + escapeHtml(action) + '" data-async-action>' +
        '<button class="' + escapeHtml(className) + '" type="submit" title="' + escapeHtml(title) + '">' + escapeHtml(label) + '</button>' +
      '</form>';
    }

    function renderRow(link) {
      return '<div class="bookmark-row' + (Number(link.id) === state.selectedId ? ' selected' : '') + '" role="button" tabindex="0" data-link-row data-link-id="' + link.id + '">' +
        '<span class="select-box" aria-hidden="true"></span>' +
        '<span>' + renderThumbnail(link) + '</span>' +
        '<span class="item-main">' +
          '<a class="item-title" href="/links/' + link.id + '" data-link-open>' + escapeHtml(rowTitle(link)) + '</a>' +
          '<span class="summary">' + escapeHtml(rowContext(link)) + '</span>' +
          '<span class="item-meta"><span>' + escapeHtml(link.category || 'Uncategorized') + '</span><span>·</span><span>' + escapeHtml(formatDate(link.message_date || link.created_at)) + '</span>' + renderStatus(link.status) + renderScore(link.score) + '</span>' +
          '<span class="tags">' + renderTags(link.tags_json, 3) + '</span>' +
          '<span class="url-line mobile-only">' + escapeHtml(compactUrl(link.original_url)) + '</span>' +
        '</span>' +
        '<span class="row-actions">' +
          '<a class="icon-button" href="' + escapeHtml(link.original_url) + '" target="_blank" rel="noreferrer" title="Open TikTok" data-link-open>↗</a>' +
          actionButton('↻', '/links/' + link.id + '/analyze', 'icon-button', 'Re-analyze') +
        '</span>' +
      '</div>';
    }

    function renderInspector(link) {
      if (!els.inspector || !link) return;
      const title = rowTitle(link);
      const caption = shortText(link.title, 600);
      const detailedSummary = shortText(link.detailed_summary, 700);
      const actionItems = parseArray(link.action_items_json);

      els.inspector.innerHTML =
        '<div class="inspector-head"><div class="inspector-title">Details</div><a class="icon-button" href="/links/' + link.id + '" title="Open details">Full</a></div>' +
        (link.thumbnail_url ? renderThumbnail(link, 'inspector-thumb') : '<div class="inspector-placeholder">No thumbnail</div>') +
        '<div class="inspector-actions">' +
          '<a class="button primary" href="' + escapeHtml(link.original_url) + '" target="_blank" rel="noreferrer">Open TikTok</a>' +
          actionButton('Re-analyze', '/links/' + link.id + '/analyze', 'button', 'Re-analyze') +
          actionButton('Archive', '/links/' + link.id + '/archive', 'button', 'Archive') +
        '</div>' +
        '<div class="detail-grid"><div class="detail-block"><div class="detail-label">Status</div><div class="detail-value">' + renderStatus(link.status) + '</div></div>' +
        '<div class="detail-block"><div class="detail-label">Score</div><div class="detail-value">' + renderScore(link.score) + ' / 10</div></div></div>' +
        '<div class="detail-block"><div class="detail-label">Summary</div><div class="detail-value inspector-title-text">' + escapeHtml(title) + '</div></div>' +
        '<div class="detail-block"><div class="detail-label">Category</div><div class="detail-value">' + escapeHtml(link.category || 'Uncategorized') + '</div></div>' +
        '<div class="detail-block"><div class="detail-label">Tags</div><div class="tags">' + renderTags(link.tags_json, 10) + '</div></div>' +
        (actionItems.length ? '<div class="detail-block"><div class="detail-label">Action items</div><div class="detail-value action-items">' + actionItems.map((item) => '<div>' + escapeHtml(item) + '</div>').join('') + '</div></div>' : '') +
        '<div class="detail-block"><div class="detail-label">Original URL</div><div class="detail-value"><a href="' + escapeHtml(link.original_url) + '" target="_blank" rel="noreferrer">' + escapeHtml(compactUrl(link.original_url)) + '</a></div></div>' +
        '<div class="detail-block"><div class="detail-label">Saved via Telegram</div><div class="detail-value">' + escapeHtml(formatDate(link.message_date || link.created_at)) + '</div></div>' +
        (link.author ? '<div class="detail-block"><div class="detail-label">Author</div><div class="detail-value">' + escapeHtml(link.author) + '</div></div>' : '') +
        (caption ? '<details class="raw-block"><summary>TikTok caption</summary><pre>' + escapeHtml(caption) + '</pre></details>' : '') +
        (detailedSummary ? '<details class="raw-block"><summary>Detailed summary</summary><pre>' + escapeHtml(detailedSummary) + '</pre></details>' : '') +
        '<details class="raw-block"><summary>Raw AI response</summary><pre>' + escapeHtml(link.raw_response_json || '{}') + '</pre></details>';
    }

    function apiForAction(pathname) {
      if (pathname === '/actions/import') return '/api/import';
      if (pathname === '/actions/analyze-pending') return '/api/analyze-pending';
      if (pathname === '/actions/analyze-weak') return '/api/analyze-weak';
      if (pathname.startsWith('/links/')) return '/api' + pathname;
      return pathname;
    }

    function setButtonsDisabled(disabled) {
      document.querySelectorAll('button').forEach((button) => {
        button.disabled = disabled;
      });
    }

    function showPanel(title, message) {
      els.panel?.classList.add('active');
      if (els.title) els.title.textContent = title;
      if (els.message) els.message.textContent = message;
      if (els.bar) els.bar.style.width = '2%';
      if (els.ring) els.ring.style.setProperty('--progress', '8%');
      if (els.ringText) els.ringText.textContent = '0%';
      if (els.log) els.log.innerHTML = '';
    }

    async function refreshLinks() {
      if (!els.list || !els.filters) return;
      const params = new URLSearchParams(new FormData(els.filters));
      const response = await fetch('/api/links?' + params.toString());
      const links = await response.json();
      if (!links.some((link) => Number(link.id) === state.selectedId)) {
        state.selectedId = Number(links[0]?.id || 0);
      }
      els.list.innerHTML = links.map(renderRow).join('');
      if (els.tableWrap) els.tableWrap.style.display = links.length ? '' : 'none';
      if (els.empty) els.empty.style.display = links.length ? 'none' : '';
      if (state.selectedId) {
        const selected = links.find((link) => Number(link.id) === state.selectedId) || links[0];
        if (selected) renderInspector(selected);
      }
    }

    function updateJob(job) {
      const total = job.total || 0;
      const current = job.current || 0;
      const percent = total > 0 ? Math.max(4, Math.round((current / total) * 100)) : 12;
      if (els.message) els.message.textContent = job.message;
      if (els.bar) els.bar.style.width = Math.min(percent, 100) + '%';
      if (els.ring) els.ring.style.setProperty('--progress', Math.min(percent, 100) + '%');
      if (els.ringText) els.ringText.textContent = Math.min(percent, 100) + '%';
      if (els.log) {
        els.log.innerHTML = job.events
          .slice()
          .reverse()
          .slice(0, 3)
          .map((event) => '<div>' + escapeHtml(new Date(event.at).toLocaleTimeString() + ' ' + event.message) + '</div>')
          .join('');
      }
    }

    async function pollJob(id) {
      if (state.polling) window.clearInterval(state.polling);
      state.polling = window.setInterval(async () => {
        const response = await fetch('/api/jobs/' + id);
        const job = await response.json();
        updateJob(job);
        if (job.status === 'succeeded' || job.status === 'failed') {
          window.clearInterval(state.polling);
          state.polling = null;
          setButtonsDisabled(false);
          await refreshLinks();
        }
      }, 800);
    }

    async function submitAsync(form) {
      const url = new URL(form.action, window.location.href);
      const apiPath = apiForAction(url.pathname);
      showPanel(form.querySelector('button')?.textContent || 'Running', 'Starting...');
      setButtonsDisabled(true);

      try {
        const response = await fetch(apiPath, { method: 'POST' });
        const payload = await response.json();
        if (payload.id && payload.status) {
          await pollJob(payload.id);
          return;
        }

        setButtonsDisabled(false);
        await refreshLinks();
      } catch (error) {
        if (els.message) els.message.textContent = error instanceof Error ? error.message : 'Action failed';
        setButtonsDisabled(false);
      }
    }

    document.addEventListener('submit', (event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      if (!form.matches('[data-async-action]')) return;
      event.preventDefault();
      void submitAsync(form);
    });

    document.addEventListener('click', async (event) => {
      if (event.target instanceof Element && event.target.closest('[data-link-open], form, button')) return;
      const row = event.target instanceof Element ? event.target.closest('[data-link-row]') : null;
      if (!(row instanceof HTMLElement)) return;
      state.selectedId = Number(row.dataset.linkId || 0);
      document.querySelectorAll('[data-link-row]').forEach((item) => item.classList.toggle('selected', item === row));
      const response = await fetch('/api/links/' + state.selectedId);
      if (response.ok) renderInspector(await response.json());
    });
  </script>`;
}

export function renderIndexView(input: IndexViewInput): string {
  const counts = countsByStatus(input.links);
  const categoryOptions = [
    option("all", "All categories", input.filters.category ?? "all"),
    ...input.categories.map((category) => option(category, category, input.filters.category))
  ].join("");
  const selectedLink = input.links[0];
  const notice = input.notice ? `<div class="notice">${escapeHtml(input.notice)}</div>` : "";
  const rows = input.links.map((link, index) => renderLinkRow(link, index === 0)).join("");

  const content = `
    <div class="topbar">
      <div class="brand">
        <div class="brand-mark">S</div>
        <h1>Saved Catalog</h1>
        <div class="local-meta"><span class="dot"></span><span>Local only</span><span>127.0.0.1:3000</span></div>
      </div>
      <div class="top-actions">
        <form method="post" action="/actions/import" data-async-action><button type="submit" class="button primary">Refresh from Telegram</button></form>
        <form method="post" action="/actions/analyze-pending" data-async-action><button type="submit" class="button primary">Analyze pending</button></form>
        <form method="post" action="/actions/analyze-weak" data-async-action><button type="submit" class="button">Re-analyze weak</button></form>
      </div>
    </div>

    ${notice}

    <div class="layout-grid">
      <aside class="sidebar">
        <form method="get" action="/" data-filters>
          <div class="sidebar-title">Search & filters</div>
          <div class="field">
            <label for="q">Search</label>
            <input id="q" type="search" name="q" placeholder="Search links, notes, tags..." value="${escapeHtml(input.filters.q ?? "")}">
          </div>
          <div class="field">
            <label>Status</label>
            <div class="status-stack">${renderStatusFilters(input.filters.status, counts)}</div>
          </div>
          <div class="field">
            <label for="category">Category</label>
            <select id="category" name="category">${categoryOptions}</select>
          </div>
          <div class="field">
            <label for="archived">Archive</label>
            <select id="archived" name="archived">
              ${option("0", "Active only", input.filters.archived ?? "0")}
              ${option("1", "Archived only", input.filters.archived)}
              ${option("all", "All links", input.filters.archived)}
            </select>
          </div>
          <div class="field">
            <button class="button primary" type="submit">Apply filters</button>
          </div>
          <div class="sidebar-footer">
            <span>${input.links.length} results</span>
            <a href="/">Clear filters</a>
          </div>
        </form>
      </aside>

      <section>
        <section class="job-panel" data-job-panel>
          <div class="job-head">
            <div class="progress-ring" data-job-ring><span data-job-ring-text>0%</span></div>
            <div>
              <div class="job-title-line"><strong data-job-title>Job</strong></div>
              <div class="job-message" data-job-message>Idle</div>
            </div>
            <div class="job-log" data-job-log></div>
          </div>
          <div class="progress"><div class="progress-bar" data-job-bar></div></div>
        </section>

        <section class="workspace" data-table-wrap style="${input.links.length === 0 ? "display:none" : ""}">
          <div class="list-head">
            <span></span>
            <span>Video</span>
            <span>Bookmark</span>
            <span>Actions</span>
          </div>
          <div class="bookmark-list" data-links-list>${rows}</div>
        </section>
        <div class="empty" data-empty style="${input.links.length === 0 ? "" : "display:none"}">No links found.</div>
      </section>

      ${renderInspector(selectedLink)}
    </div>
    ${renderClientScript()}
  `;

  return renderLayout("telegram-saved-catalog", content);
}
