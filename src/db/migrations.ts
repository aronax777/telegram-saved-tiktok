import type { Database } from "better-sqlite3";

export function runMigrations(db: Database): void {
  db.exec(`
    pragma foreign_keys = on;

    create table if not exists telegram_messages (
      id integer primary key autoincrement,
      telegram_message_id integer not null unique,
      message_date text,
      text text,
      raw_json text,
      imported_at text not null default current_timestamp
    );

    create table if not exists links (
      id integer primary key autoincrement,
      telegram_message_id integer not null,
      original_url text not null,
      normalized_url text not null unique,
      platform text not null,
      title text,
      description text,
      author text,
      thumbnail_url text,
      status text not null default 'new'
        check (status in ('new', 'pending_analysis', 'analyzed', 'analysis_failed', 'ignored')),
      is_archived integer not null default 0,
      created_at text not null default current_timestamp,
      updated_at text not null default current_timestamp,
      foreign key (telegram_message_id) references telegram_messages(telegram_message_id)
    );

    create table if not exists link_analysis (
      id integer primary key autoincrement,
      link_id integer not null unique,
      summary text,
      detailed_summary text,
      category text,
      tags_json text,
      action_items_json text,
      score integer,
      language text,
      content_type text,
      model text,
      raw_response_json text,
      analyzed_at text not null default current_timestamp,
      foreign key (link_id) references links(id) on delete cascade
    );

    create table if not exists app_state (
      key text primary key,
      value text not null,
      updated_at text not null default current_timestamp
    );

    create table if not exists events_log (
      id integer primary key autoincrement,
      level text not null,
      message text not null,
      details_json text,
      created_at text not null default current_timestamp
    );

    create index if not exists idx_links_status on links(status);
    create index if not exists idx_links_archived on links(is_archived);
    create index if not exists idx_links_platform on links(platform);
    create index if not exists idx_link_analysis_category on link_analysis(category);
  `);

  db.prepare(`
    insert into app_state (key, value, updated_at)
    values ('schema_version', '1', current_timestamp)
    on conflict(key) do update set value = excluded.value, updated_at = current_timestamp
  `).run();
}
