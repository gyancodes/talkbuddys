import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { config } from "../config/index.js";
import { logger } from "./logger.js";
import * as schema from "../db/schema.js";

const pool = new Pool({
  connectionString: config.database.url,
});

pool.on("error", (err) => {
  logger.error({ err }, "Unexpected PostgreSQL pool error");
});

pool.on("connect", () => {
  logger.debug("PostgreSQL pool connection established");
});

export const db = drizzle(pool, { schema });
export { pool };
