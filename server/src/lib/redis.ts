import { createClient } from "redis";
import { config } from "../config/index.js";
import { logger } from "./logger.js";

export const redisClient = createClient({
  url: config.redis.url,
  socket: {
    reconnectStrategy: (retries: number) => {
      if (retries > 5) {
        logger.error("Maximum Redis connection attempts exceeded");
        return new Error("Unable to connect to Redis");
      }
      logger.warn({ attempt: retries + 1 }, "Redis reconnecting");
      return retries * 1000;
    },
  },
});

redisClient.on("error", (err) => {
  logger.error({ err }, "Redis client error");
});

redisClient.on("connect", () => {
  logger.info("Redis connection established");
});

export const connectRedis = async (): Promise<void> => {
  try {
    logger.info("Connecting to Redis...");
    await redisClient.connect();
  } catch (error) {
    logger.error({ error }, "Redis connection failed");
    logger.warn(
      "Server will continue without Redis — presence functionality will be limited",
    );
  }
};
