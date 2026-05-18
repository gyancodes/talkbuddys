import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { config } from "../config/index.js";
import { log } from "./logger.js";
import * as schema from "../db/schema.js";

const pool = new Pool({
  connectionString: config.database.url.replace(/sslmode=(prefer|require|verify-ca)/i, "sslmode=verify-full"),
  connectionTimeoutMillis: config.database.connectionTimeoutMs,
  idleTimeoutMillis: config.database.idleTimeoutMs,
});

pool.on("error", (err) => {
  log.db.error({ err }, "PostgreSQL pool error");
});

if (config.logging.logDbPoolEvents) {
  pool.on("connect", () => {
    log.db.debug("PostgreSQL pool connection established");
  });

  pool.on("acquire", () => {
    log.db.debug("PostgreSQL client acquired from pool");
  });

  pool.on("remove", () => {
    log.db.debug("PostgreSQL client removed from pool");
  });
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Database check timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    promise
      .then((result) => {
        clearTimeout(timer);
        resolve(result);
      })
      .catch((error) => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

export interface DatabaseHealthResult {
  healthy: boolean;
  durationMs: number;
  error?: string;
}

export async function verifyDatabaseConnection(
  timeoutMs: number = config.startup.dependencyTimeoutMs,
): Promise<DatabaseHealthResult> {
  const startedAt = Date.now();

  try {
    await withTimeout(pool.query("SELECT 1"), timeoutMs);
    return {
      healthy: true,
      durationMs: Date.now() - startedAt,
    };
  } catch (error) {
    return {
      healthy: false,
      durationMs: Date.now() - startedAt,
      error: getErrorMessage(error),
    };
  }
}

export const db = drizzle(pool, { schema });
export const compatDb = drizzle(pool);
export { pool };
