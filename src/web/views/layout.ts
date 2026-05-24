export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function renderLayout(title: string, content: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(title)}</title>
    <style>
      :root {
        color-scheme: dark;
        --bg: #0b0f12;
        --shell: #0f1418;
        --panel: #141a1f;
        --panel-soft: #171e24;
        --panel-strong: #1c252c;
        --text: #e8edf1;
        --muted: #9ca7b4;
        --faint: #687484;
        --border: #2b343d;
        --border-soft: #202930;
        --accent: #45c7b0;
        --accent-soft: rgba(69, 199, 176, 0.14);
        --accent-border: rgba(69, 199, 176, 0.45);
        --warning: #d6a421;
        --warning-soft: rgba(214, 164, 33, 0.14);
        --danger: #ee737e;
        --danger-soft: rgba(238, 115, 126, 0.14);
        --radius: 8px;
      }

      * { box-sizing: border-box; }

      body {
        margin: 0;
        background: var(--bg);
        color: var(--text);
        font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        font-size: 14px;
        line-height: 1.45;
      }

      a { color: var(--accent); text-decoration: none; }
      a:hover { text-decoration: underline; }

      button, input, select {
        font: inherit;
      }

      button {
        cursor: pointer;
      }

      button:disabled {
        cursor: not-allowed;
        opacity: 0.55;
      }

      .app-shell {
        min-height: 100vh;
        padding: 14px;
      }

      .topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 18px;
        min-height: 46px;
        margin-bottom: 12px;
      }

      .brand {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
      }

      .brand-mark {
        display: grid;
        place-items: center;
        width: 28px;
        height: 28px;
        border: 1px solid var(--accent-border);
        border-radius: 7px;
        color: var(--accent);
        font-size: 18px;
      }

      h1 {
        margin: 0;
        font-size: 22px;
        line-height: 1.1;
        letter-spacing: 0;
      }

      .local-meta {
        display: flex;
        gap: 10px;
        align-items: center;
        color: var(--muted);
        font-size: 13px;
        white-space: nowrap;
      }

      .dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--accent);
      }

      .top-actions, .row-actions, .actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }

      .button {
        min-height: 34px;
        border: 1px solid var(--border);
        border-radius: 7px;
        background: var(--panel-strong);
        color: var(--text);
        padding: 7px 11px;
        line-height: 1.1;
      }

      .button.primary {
        border-color: var(--accent-border);
        background: rgba(28, 82, 74, 0.55);
        color: #dffff8;
      }

      .button.danger {
        border-color: rgba(238, 115, 126, 0.5);
        background: var(--danger-soft);
        color: #ffdce0;
      }

      .button.ghost {
        background: transparent;
      }

      .icon-button {
        display: inline-grid;
        place-items: center;
        width: 34px;
        height: 34px;
        border: 1px solid var(--border);
        border-radius: 7px;
        background: transparent;
        color: var(--muted);
      }

      .layout-grid {
        display: grid;
        grid-template-columns: 240px minmax(0, 1fr) 330px;
        gap: 10px;
        align-items: start;
      }

      .sidebar, .workspace, .inspector, .job-panel {
        border: 1px solid var(--border-soft);
        background: var(--panel);
        border-radius: var(--radius);
      }

      .sidebar {
        position: sticky;
        top: 14px;
        padding: 14px;
      }

      .sidebar-title, .section-label {
        color: var(--accent);
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }

      .field {
        margin-top: 14px;
      }

      .field label {
        display: block;
        margin-bottom: 7px;
        color: var(--muted);
        font-size: 13px;
        font-weight: 650;
      }

      input, select {
        width: 100%;
        min-height: 36px;
        border: 1px solid var(--border);
        border-radius: 7px;
        background: #10161b;
        color: var(--text);
        padding: 8px 10px;
        outline: none;
      }

      input:focus, select:focus {
        border-color: var(--accent-border);
      }

      .status-stack {
        display: grid;
        gap: 6px;
      }

      .status-filter {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        min-height: 36px;
        border: 1px solid var(--border-soft);
        border-radius: 7px;
        background: #11171c;
        color: var(--muted);
        padding: 7px 10px;
      }

      .status-filter.active {
        border-color: var(--accent-border);
        background: var(--accent-soft);
        color: var(--text);
      }

      .status-left {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .status-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--faint);
      }

      .status-dot.analyzed { background: var(--accent); }
      .status-dot.pending_analysis, .status-dot.new { background: var(--warning); }
      .status-dot.analysis_failed { background: var(--danger); }

      .count {
        color: var(--faint);
        font-size: 12px;
      }

      .toggle-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        color: var(--muted);
        font-size: 13px;
      }

      .toggle-row input {
        width: auto;
        min-height: auto;
      }

      .sidebar-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-top: 20px;
        padding-top: 12px;
        border-top: 1px solid var(--border-soft);
        color: var(--muted);
        font-size: 12px;
      }

      .workspace {
        overflow: hidden;
      }

      .job-panel {
        display: none;
        margin-bottom: 10px;
        padding: 14px;
      }

      .job-panel.active {
        display: block;
      }

      .job-head {
        display: grid;
        grid-template-columns: 72px minmax(0, 1fr) minmax(150px, 280px);
        gap: 18px;
        align-items: center;
      }

      .progress-ring {
        display: grid;
        place-items: center;
        width: 58px;
        height: 58px;
        border-radius: 50%;
        background: conic-gradient(var(--accent) var(--progress, 8%), var(--panel-strong) 0);
      }

      .progress-ring span {
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        border-radius: 50%;
        background: var(--panel);
        font-weight: 700;
      }

      .job-title-line {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 2px;
      }

      .job-title-line strong {
        font-size: 16px;
      }

      .job-message {
        color: var(--muted);
        font-size: 13px;
      }

      .job-log {
        color: var(--muted);
        font-size: 12px;
        max-height: 54px;
        overflow: auto;
      }

      .progress {
        height: 5px;
        overflow: hidden;
        background: var(--panel-strong);
      }

      .progress-bar {
        width: 0%;
        height: 100%;
        background: var(--accent);
        transition: width 160ms ease;
      }

      .list-head, .bookmark-row {
        display: grid;
        grid-template-columns: 18px 76px minmax(0, 1fr) 78px;
        gap: 12px;
        align-items: center;
      }

      .list-head {
        min-height: 46px;
        padding: 0 14px;
        color: var(--muted);
        font-size: 11px;
        font-weight: 750;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        border-bottom: 1px solid var(--border-soft);
      }

      .bookmark-list {
        display: grid;
      }

      .bookmark-row {
        position: relative;
        min-height: 112px;
        border: 0;
        border-bottom: 1px solid var(--border-soft);
        background: transparent;
        color: inherit;
        padding: 12px 14px;
        text-align: left;
        width: 100%;
        cursor: pointer;
      }

      .bookmark-row:hover,
      .bookmark-row.selected {
        background: linear-gradient(90deg, rgba(69, 199, 176, 0.13), rgba(69, 199, 176, 0.03));
      }

      .bookmark-row:focus {
        outline: none;
      }

      .bookmark-row:focus-visible {
        outline: 1px solid var(--accent-border);
        outline-offset: -1px;
      }

      .bookmark-row.selected {
        box-shadow: inset 2px 0 0 var(--accent);
      }

      .select-box {
        width: 14px;
        height: 14px;
        border: 1px solid var(--border);
        border-radius: 4px;
      }

      .thumb {
        display: block;
        width: 72px;
        aspect-ratio: 9 / 13;
        object-fit: cover;
        border-radius: 7px;
        border: 1px solid var(--border);
        background: var(--panel-strong);
      }

      .thumb-placeholder {
        display: grid;
        width: 72px;
        aspect-ratio: 9 / 13;
        place-items: center;
        border-radius: 7px;
        border: 1px dashed var(--border);
        color: var(--muted);
        font-size: 11px;
      }

      .item-main {
        min-width: 0;
      }

      .item-title {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        overflow: hidden;
        color: var(--text);
        font-weight: 760;
        font-size: 15px;
        line-height: 1.25;
        margin-bottom: 5px;
      }

      .item-title:hover {
        color: var(--accent);
        text-decoration: none;
      }

      .summary {
        display: -webkit-box;
        -webkit-line-clamp: 1;
        -webkit-box-orient: vertical;
        overflow: hidden;
        color: var(--muted);
        font-size: 13px;
        line-height: 1.35;
        margin-bottom: 7px;
      }

      .url-line {
        color: var(--faint);
        font-size: 12px;
        overflow-wrap: anywhere;
      }

      .tags {
        display: flex;
        align-items: center;
        flex-wrap: nowrap;
        gap: 5px;
        overflow: hidden;
      }

      .tag {
        display: inline-flex;
        align-items: center;
        max-width: 130px;
        min-height: 22px;
        border: 1px solid var(--border);
        border-radius: 999px;
        color: var(--muted);
        background: rgba(255,255,255,0.025);
        padding: 2px 8px;
        font-size: 12px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .category {
        color: #cfd7de;
        font-size: 13px;
        line-height: 1.3;
      }

      .item-meta {
        display: flex;
        align-items: center;
        flex-wrap: nowrap;
        gap: 8px;
        margin-bottom: 8px;
        color: var(--faint);
        font-size: 12px;
        min-width: 0;
        overflow: hidden;
      }

      .item-meta > span:first-child {
        max-width: min(240px, 44%);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        flex: 0 1 auto;
      }

      .item-meta > span:nth-child(3) {
        min-width: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        flex: 1 1 auto;
      }

      .item-meta .status {
        min-height: 23px;
        padding: 2px 7px;
        font-size: 11px;
      }

      .item-meta .score {
        min-width: 24px;
        height: 24px;
        border-radius: 6px;
        font-size: 12px;
      }

      .score {
        display: inline-grid;
        place-items: center;
        min-width: 32px;
        height: 32px;
        border: 1px solid rgba(214, 164, 33, 0.72);
        border-radius: 7px;
        color: #ffd76f;
        background: var(--warning-soft);
        font-weight: 780;
      }

      .status {
        display: inline-flex;
        align-items: center;
        width: max-content;
        max-width: 100%;
        min-height: 28px;
        border: 1px solid var(--border);
        border-radius: 7px;
        padding: 4px 9px;
        color: var(--text);
        background: rgba(255,255,255,0.025);
        font-size: 12px;
        white-space: nowrap;
      }

      .status.analyzed {
        color: #bff8ed;
        border-color: var(--accent-border);
        background: var(--accent-soft);
      }

      .status.pending_analysis,
      .status.new {
        color: #ffe2a3;
        border-color: rgba(214, 164, 33, 0.48);
        background: var(--warning-soft);
      }

      .status.analysis_failed {
        color: #ffdce0;
        border-color: rgba(238, 115, 126, 0.48);
        background: var(--danger-soft);
      }

      .row-actions {
        justify-content: flex-end;
        flex-wrap: nowrap;
      }

      .inline-form {
        display: inline;
      }

      .inspector {
        position: sticky;
        top: 14px;
        padding: 14px;
        max-height: calc(100vh - 28px);
        overflow: auto;
      }

      .inspector-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 14px;
      }

      .inspector-title {
        color: var(--muted);
        font-size: 12px;
        font-weight: 750;
        letter-spacing: 0.06em;
        text-transform: uppercase;
      }

      .inspector-thumb {
        width: 100%;
        height: auto;
        object-fit: contain;
        border: 1px solid var(--border);
        border-radius: 8px;
        background: var(--panel-strong);
        margin-bottom: 14px;
      }

      .inspector-placeholder {
        display: grid;
        place-items: center;
        min-height: 220px;
        border: 1px dashed var(--border);
        border-radius: 8px;
        color: var(--muted);
        margin-bottom: 14px;
      }

      .detail-block {
        margin-bottom: 12px;
      }

      .detail-label {
        color: var(--muted);
        font-size: 12px;
        margin-bottom: 5px;
      }

      .detail-value {
        color: #dfe5ea;
        overflow-wrap: anywhere;
        font-size: 13px;
        line-height: 1.45;
      }

      .inspector-title-text {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 4;
        overflow: hidden;
        font-size: 14px;
        font-weight: 680;
        color: var(--text);
      }

      .action-items {
        display: grid;
        gap: 5px;
      }

      .detail-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
      }

      .inspector-actions {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 14px;
      }

      .raw-block {
        border: 1px solid var(--border-soft);
        border-radius: 8px;
        overflow: hidden;
        margin-top: 8px;
      }

      .raw-block summary {
        cursor: pointer;
        padding: 9px 10px;
        color: var(--muted);
      }

      pre {
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        max-height: 220px;
        overflow: auto;
        margin: 0;
        border-top: 1px solid var(--border-soft);
        padding: 10px;
        color: var(--muted);
        font-size: 12px;
      }

      .empty {
        border: 1px dashed var(--border);
        border-radius: 8px;
        padding: 40px;
        text-align: center;
        color: var(--muted);
        margin: 14px;
      }

      .notice {
        border: 1px solid var(--border);
        background: var(--panel);
        border-radius: 8px;
        padding: 10px 12px;
        margin-bottom: 10px;
      }

      .details-grid {
        display: grid;
        grid-template-columns: 180px minmax(0, 1fr);
        gap: 10px 16px;
        border: 1px solid var(--border-soft);
        background: var(--panel);
        border-radius: 8px;
        padding: 16px;
      }

      .details-grid dt {
        color: var(--muted);
      }

      .details-grid dd {
        margin: 0;
        overflow-wrap: anywhere;
      }

      .details-thumb {
        width: min(260px, 100%);
        height: auto;
        object-fit: contain;
        border-radius: 8px;
        border: 1px solid var(--border);
        background: var(--panel-strong);
      }

      .mobile-only {
        display: none;
      }

      @media (max-width: 1180px) {
        .layout-grid {
          grid-template-columns: 220px minmax(0, 1fr);
        }

        .inspector {
          display: none;
        }

        .list-head,
        .bookmark-row {
          grid-template-columns: 18px 76px minmax(0, 1fr) 78px;
        }

        .list-head .hide-medium,
        .bookmark-row .hide-medium {
          display: none;
        }
      }

      @media (max-width: 760px) {
        .app-shell {
          padding: 10px;
        }

        .topbar,
        .brand,
        .local-meta {
          align-items: flex-start;
          flex-direction: column;
        }

        .top-actions {
          width: 100%;
        }

        .top-actions form,
        .top-actions .button {
          flex: 1;
        }

        .layout-grid {
          display: block;
        }

        .sidebar {
          position: static;
          margin-bottom: 10px;
        }

        .job-head {
          grid-template-columns: 52px minmax(0, 1fr);
        }

        .job-log {
          grid-column: 1 / -1;
        }

        .list-head {
          display: none;
        }

        .bookmark-row {
          display: grid;
          grid-template-columns: 78px minmax(0, 1fr);
          gap: 12px;
          min-height: 112px;
          padding: 12px;
        }

        .bookmark-row .select-box,
        .bookmark-row .category,
        .bookmark-row .score,
        .bookmark-row .status {
          grid-column: 2;
        }

        .bookmark-row .row-actions {
          grid-column: 1;
          grid-row: 2;
          justify-content: flex-start;
        }

        .bookmark-row .thumb,
        .bookmark-row .thumb-placeholder {
          width: 72px;
        }

        .item-main {
          grid-column: 2;
        }

        .mobile-only {
          display: block;
        }
      }
    </style>
  </head>
  <body>
    <main class="app-shell">
      ${content}
    </main>
  </body>
</html>`;
}
