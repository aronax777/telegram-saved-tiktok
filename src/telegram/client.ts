import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import type { AppConfig } from "../config.js";
import { ensureConfiguredPaths, requireTelegramConfig } from "../config.js";
import { logger } from "../utils/logger.js";

export function readSessionString(config: AppConfig): string {
  if (!existsSync(config.telegramSessionPath)) {
    return "";
  }

  return readFileSync(config.telegramSessionPath, "utf8").trim();
}

export function createTelegramClient(config: AppConfig): { client: TelegramClient; session: StringSession } {
  const { apiId, apiHash } = requireTelegramConfig(config);
  const session = new StringSession(readSessionString(config));
  const client = new TelegramClient(session, apiId, apiHash, {
    connectionRetries: 5
  });

  return { client, session };
}

export async function closeTelegramClient(client: TelegramClient): Promise<void> {
  // GramJS starts an update loop even for one-shot commands. `destroy()` marks
  // the client as stopped before closing the socket, preventing post-command
  // ping TIMEOUT noise from that background loop.
  await client.destroy();
}

export async function loginTelegram(config: AppConfig): Promise<void> {
  ensureConfiguredPaths(config);
  const { client, session } = createTelegramClient(config);
  const rl = createInterface({ input, output });

  try {
    await client.start({
      phoneNumber: async () => rl.question("Phone number: "),
      phoneCode: async () => rl.question("Telegram code: "),
      password: async () => rl.question("2FA password, if required: "),
      onError: (error) => {
        logger.error("Telegram login error", error instanceof Error ? error.message : error);
      }
    });

    writeFileSync(config.telegramSessionPath, session.save(), { mode: 0o600 });
    logger.info(`Telegram session saved to ${config.telegramSessionPath}`);
  } finally {
    rl.close();
    await closeTelegramClient(client);
  }
}
