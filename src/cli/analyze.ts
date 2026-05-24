import { analyzePendingLinks, analyzeWeakLinks } from "../analyzer/analyzer.js";
import { loadConfig } from "../config.js";
import { openDatabase } from "../db/database.js";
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

function shouldReanalyzeWeak(): boolean {
  return process.argv.includes("--reanalyze-weak");
}

async function main(): Promise<void> {
  const config = loadConfig();
  const db = openDatabase(config);

  try {
    const result = shouldReanalyzeWeak()
      ? await analyzeWeakLinks(config, db, {
        limit: readLimitArg() ?? 20,
        onProgress: (event) => {
          const progress = event.total ? ` (${event.current ?? 0}/${event.total})` : "";
          logger.info(`${event.message}${progress}`);
        }
      })
      : await analyzePendingLinks(config, db, {
        limit: readLimitArg() ?? 20,
        onProgress: (event) => {
          const progress = event.total ? ` (${event.current ?? 0}/${event.total})` : "";
          logger.info(`${event.message}${progress}`);
        }
      });
    logger.info("Analyze result", result);
  } finally {
    db.close();
  }
}

main().catch((error) => {
  logger.error("Analyze failed", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
