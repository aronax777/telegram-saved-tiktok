import { loadConfig } from "./config.js";
import { openDatabase } from "./db/database.js";
import { logger } from "./utils/logger.js";
import { createServer } from "./web/server.js";

async function main(): Promise<void> {
  const config = loadConfig();
  const db = openDatabase(config);
  const server = await createServer(config, db);

  const shutdown = async (): Promise<void> => {
    await server.close();
    db.close();
  };

  process.on("SIGINT", () => {
    void shutdown().finally(() => process.exit(0));
  });

  process.on("SIGTERM", () => {
    void shutdown().finally(() => process.exit(0));
  });

  await server.listen({ host: config.host, port: config.port });
  logger.info(`Web UI listening at http://${config.host}:${config.port}`);
}

main().catch((error) => {
  logger.error("Failed to start app", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
