import type { Database } from "better-sqlite3";
import type { TelegramMessageRecord } from "../schema.js";

export interface TelegramMessageInput {
  telegramMessageId: number;
  messageDate: string | null;
  text: string | null;
  rawJson: string | null;
}

export class TelegramMessagesRepository {
  constructor(private readonly db: Database) {}

  upsert(input: TelegramMessageInput): TelegramMessageRecord {
    this.db.prepare(`
      insert into telegram_messages (telegram_message_id, message_date, text, raw_json)
      values (@telegramMessageId, @messageDate, @text, @rawJson)
      on conflict(telegram_message_id) do update set
        message_date = excluded.message_date,
        text = excluded.text,
        raw_json = excluded.raw_json
    `).run(input);

    const record = this.db.prepare(`
      select * from telegram_messages where telegram_message_id = ?
    `).get(input.telegramMessageId) as TelegramMessageRecord | undefined;

    if (!record) {
      throw new Error(`Failed to read Telegram message ${input.telegramMessageId} after upsert`);
    }

    return record;
  }
}
