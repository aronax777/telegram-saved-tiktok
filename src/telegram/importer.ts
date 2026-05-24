import type { Database } from "better-sqlite3";
import type { AppConfig } from "../config.js";
import { LinksRepository } from "../db/repositories/linksRepository.js";
import { TelegramMessagesRepository } from "../db/repositories/telegramMessagesRepository.js";
import { fromUnixSeconds } from "../utils/dates.js";
import { safeJsonStringify } from "../utils/json.js";
import { logger } from "../utils/logger.js";
import { closeTelegramClient, createTelegramClient, readSessionString } from "./client.js";
import { extractUrls, isTikTokUrl } from "./urlExtractor.js";
import { normalizeUrl } from "./urlNormalizer.js";

export interface ImportOptions {
  limit?: number;
  onProgress?: (event: ImportProgressEvent) => void;
}

export interface ImportResult {
  scannedMessages: number;
  savedMessages: number;
  extractedUrls: number;
  createdLinks: number;
  duplicateLinks: number;
}

export interface ImportProgressEvent {
  message: string;
  current?: number;
  total?: number;
}

interface TelegramMessageLike {
  id?: number;
  date?: number;
  message?: string;
  text?: string;
  toJSON?: () => unknown;
}

function getMessageText(message: TelegramMessageLike): string {
  return message.message ?? message.text ?? "";
}

function getRawJson(message: TelegramMessageLike): string {
  if (typeof message.toJSON === "function") {
    return safeJsonStringify(message.toJSON());
  }

  return safeJsonStringify(message);
}

export async function importFromTelegram(
  config: AppConfig,
  db: Database,
  options: ImportOptions = {}
): Promise<ImportResult> {
  if (!readSessionString(config)) {
    throw new Error(`Telegram session not found at ${config.telegramSessionPath}. Run npm run login first.`);
  }

  const limit = Math.min(Math.max(options.limit ?? 500, 1), 5000);
  const messagesRepository = new TelegramMessagesRepository(db);
  const linksRepository = new LinksRepository(db);
  const { client } = createTelegramClient(config);

  const result: ImportResult = {
    scannedMessages: 0,
    savedMessages: 0,
    extractedUrls: 0,
    createdLinks: 0,
    duplicateLinks: 0
  };

  try {
    options.onProgress?.({ message: "Connecting to Telegram..." });
    await client.connect();
    options.onProgress?.({ message: "Reading Saved Messages..." });
    const me = await client.getMe();
    const messages = await client.getMessages(me as never, { limit });
    options.onProgress?.({ message: `Fetched ${messages.length} messages`, current: 0, total: messages.length });

    for (const message of messages as TelegramMessageLike[]) {
      if (typeof message.id !== "number") {
        continue;
      }

      result.scannedMessages += 1;
      const text = getMessageText(message);

      messagesRepository.upsert({
        telegramMessageId: message.id,
        messageDate: fromUnixSeconds(message.date),
        text,
        rawJson: getRawJson(message)
      });
      result.savedMessages += 1;
      if (result.scannedMessages % 25 === 0 || result.scannedMessages === messages.length) {
        options.onProgress?.({
          message: `Scanned ${result.scannedMessages}/${messages.length} messages`,
          current: result.scannedMessages,
          total: messages.length
        });
      }

      for (const url of extractUrls(text).filter(isTikTokUrl)) {
        result.extractedUrls += 1;
        const { created } = linksRepository.createIfMissing({
          telegramMessageId: message.id,
          originalUrl: url,
          normalizedUrl: normalizeUrl(url),
          platform: "tiktok"
        });

        if (created) {
          result.createdLinks += 1;
          options.onProgress?.({
            message: `New TikTok link: ${url}`,
            current: result.scannedMessages,
            total: messages.length
          });
        } else {
          result.duplicateLinks += 1;
        }
      }
    }

    options.onProgress?.({
      message: `Import complete: ${result.createdLinks} new, ${result.duplicateLinks} duplicates`,
      current: messages.length,
      total: messages.length
    });
    return result;
  } finally {
    logger.info("Telegram import finished", result);
    await closeTelegramClient(client);
  }
}
