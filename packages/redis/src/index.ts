import { Redis, type RedisOptions } from "ioredis";

/**
 * Standard Redis connection options for BullMQ and worker services.
 */
export const redisConnectionOptions: RedisOptions = {
  host: process.env.REDIS_HOST || "localhost",
  port: Number(process.env.REDIS_PORT) || 6379,
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
};

/**
 * Creates a new Redis client instance using the standardized configuration.
 */
export function createRedisClient(customOptions?: Partial<RedisOptions>): Redis {
  const options: RedisOptions = {
    ...redisConnectionOptions,
    ...customOptions,
  };

  const client = new Redis(options);

  client.on("error", (error) => {
    console.error("[Redis] Connection error:", error);
  });

  return client;
}

export { Redis };
export type { RedisOptions };
