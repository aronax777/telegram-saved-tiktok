import { loadConfig } from "../config.js";
import { loginTelegram } from "../telegram/client.js";
import { logger } from "../utils/logger.js";

async function main(): Promise<void> {
  const config = loadConfig();
  await loginTelegram(config);
}

main().catch((error) => {
  logger.error("Login failed", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
