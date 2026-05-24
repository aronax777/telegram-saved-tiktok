import formBody from "@fastify/formbody";
import Fastify from "fastify";
import type { Database } from "better-sqlite3";
import type { AppConfig } from "../config.js";
import { registerRoutes } from "./routes.js";

export async function createServer(config: AppConfig, db: Database) {
  const app = Fastify({
    logger: false
  });

  await app.register(formBody);
  await registerRoutes(app, config, db);

  return app;
}
