import { loadConfig } from "../config.js";
import { openDatabase } from "../db/database.js";
import { importFromTelegram } from "../telegram/importer.js";
import { logger } from "../utils/logger.js";

function readLimitArg(): number | undefined {
  const limitArg = process.argv.find((arg) => arg.startsWith("--limit"));
  if (!limitArg) {
    return undefined;
  }

  const [, value] = limitArg.includes("=") ? limitArg.split("=") : [limitArg, process.argv[process.argv.indexOf(limitArg) + 1]];
  if (!value) {
    throw new Error("--limit requires a value");
  }

  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed)) {
    throw new Error("--limit must be an integer");
  }

  return parsed;
}

async function main(): Promise<void> {
  const config = loadConfig();
  const db = openDatabase(config);

  try {
    const result = await importFromTelegram(config, db, {
      limit: readLimitArg(),
      onProgress: (event) => {
        const progress = event.total ? ` (${event.current ?? 0}/${event.total})` : "";
        logger.info(`${event.message}${progress}`);
      }
    });
    logger.info("Import result", result);
  } finally {
    db.close();
  }
}

main().catch((error) => {
  logger.error("Import failed", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
