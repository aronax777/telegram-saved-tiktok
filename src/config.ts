import "dotenv/config";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

export type AiProviderName = "ollama" | "openai-compatible";

export interface AppConfig {
  telegramApiId?: number;
  telegramApiHash?: string;
  telegramSessionPath: string;
  dbPath: string;
  host: string;
  port: number;
  aiProvider: AiProviderName;
  ollamaBaseUrl: string;
  ollamaModel: string;
}

function resolveFromCwd(value: string): string {
  return resolve(process.cwd(), value);
}

function parseOptionalInt(value: string | undefined, name: string): number | undefined {
  if (!value) {
    return undefined;
  }

  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed)) {
    throw new Error(`${name} must be an integer`);
  }

  return parsed;
}

function parseAiProvider(value: string | undefined): AiProviderName {
  if (!value || value === "ollama") {
    return "ollama";
  }

  if (value === "openai-compatible") {
    return "openai-compatible";
  }

  throw new Error(`Unsupported AI_PROVIDER "${value}"`);
}

export function loadConfig(): AppConfig {
  return {
    telegramApiId: parseOptionalInt(process.env.TELEGRAM_API_ID, "TELEGRAM_API_ID"),
    telegramApiHash: process.env.TELEGRAM_API_HASH,
    telegramSessionPath: resolveFromCwd(process.env.TELEGRAM_SESSION_PATH ?? "./data/telegram.session.txt"),
    dbPath: resolveFromCwd(process.env.DB_PATH ?? "./data/catalog.db"),
    host: process.env.HOST ?? "127.0.0.1",
    port: parseOptionalInt(process.env.PORT, "PORT") ?? 3000,
    aiProvider: parseAiProvider(process.env.AI_PROVIDER),
    ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? "http://192.168.50.100:11434",
    ollamaModel: process.env.OLLAMA_MODEL ?? "qwen3.6:27b-q4_K_M"
  };
}

export function ensureConfiguredPaths(config: AppConfig): void {
  mkdirSync(dirname(config.dbPath), { recursive: true });
  mkdirSync(dirname(config.telegramSessionPath), { recursive: true });
}

export function requireTelegramConfig(config: AppConfig): { apiId: number; apiHash: string } {
  if (!config.telegramApiId || !config.telegramApiHash) {
    throw new Error("TELEGRAM_API_ID and TELEGRAM_API_HASH must be set before using Telegram commands");
  }

  return {
    apiId: config.telegramApiId,
    apiHash: config.telegramApiHash
  };
}
