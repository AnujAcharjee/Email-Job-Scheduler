import { createRedisClient, type Redis } from "@repo/redis";

export class RateLimiterService {
  private redis: Redis;

  constructor(redisClient?: Redis) {
    this.redis = redisClient || createRedisClient();
  }

  /**
   * Generates a key corresponding to the sender's current 1-hour tumbling window.
   * e.g., ratelimit:sender:abc:2026-11-24T15
   */
  private getHourlyKey(senderId: string, date = new Date()): string {
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, "0");
    const day = String(date.getUTCDate()).padStart(2, "0");
    const hour = String(date.getUTCHours()).padStart(2, "0");
    return `ratelimit:sender:${senderId}:${year}-${month}-${day}T${hour}`;
  }

  private getLastSentKey(senderId: string): string {
    return `last_sent:sender:${senderId}`;
  }

  /**
   * Calculates milliseconds remaining until the current UTC hour rolls over.
   */
  public getMsUntilNextHour(date = new Date()): number {
    const minutes = date.getUTCMinutes();
    const seconds = date.getUTCSeconds();
    const ms = date.getUTCMilliseconds();
    const remainingMs =
      (60 - minutes - 1) * 60 * 1000 +
      (60 - seconds - 1) * 1000 +
      (1000 - ms) +
      5000; // 5-second buffer to ensure the new window has begun
    return Math.max(remainingMs, 5000);
  }

  /**
   * Checks if sender has exceeded their hourly limit.
   */
  public async checkRateLimit(
    senderId: string,
    hourlyLimit: number
  ): Promise<{
    allowed: boolean;
    currentCount: number;
    limit: number;
    retryAfterMs?: number;
  }> {
    const key = this.getHourlyKey(senderId);
    const countStr = await this.redis.get(key);
    const currentCount = countStr ? parseInt(countStr, 10) : 0;

    if (currentCount >= hourlyLimit) {
      const retryAfterMs = this.getMsUntilNextHour();
      return {
        allowed: false,
        currentCount,
        limit: hourlyLimit,
        retryAfterMs,
      };
    }

    return {
      allowed: true,
      currentCount,
      limit: hourlyLimit,
    };
  }

  /**
   * Atomically reserves a rate limit slot upfront to prevent race conditions
   * across concurrent worker jobs. If the limit is exceeded, immediately
   * decrements the counter back and returns allowed: false with retryAfterMs.
   */
  public async reserveRateLimit(
    senderId: string,
    hourlyLimit: number
  ): Promise<{
    allowed: boolean;
    currentCount: number;
    limit: number;
    retryAfterMs?: number;
  }> {
    const key = this.getHourlyKey(senderId);
    const count = await this.redis.incr(key);

    if (count === 1) {
      await this.redis.expire(key, 7200); // 2 hours TTL for safety
    }

    if (count > hourlyLimit) {
      // Revert reservation because quota has been exhausted
      await this.redis.decr(key);
      const retryAfterMs = this.getMsUntilNextHour();
      return {
        allowed: false,
        currentCount: count - 1,
        limit: hourlyLimit,
        retryAfterMs,
      };
    }

    return {
      allowed: true,
      currentCount: count,
      limit: hourlyLimit,
    };
  }

  /**
   * Decrements the sent count in case email dispatch fails, releasing the reserved slot.
   */
  public async decrementCount(senderId: string): Promise<number> {
    const key = this.getHourlyKey(senderId);
    const count = await this.redis.decr(key);
    if (count < 0) {
      await this.redis.set(key, "0", "EX", 7200);
      return 0;
    }
    return count;
  }

  /**
   * Increments the sent count for the sender in the current hourly window.
   */
  public async incrementCount(senderId: string): Promise<number> {
    const key = this.getHourlyKey(senderId);
    const multi = this.redis.multi();
    multi.incr(key);
    multi.expire(key, 7200); // 2 hours TTL for safety
    const results = await multi.exec();

    if (!results || !results[0]) {
      return 1;
    }

    const [err, count] = results[0];
    if (err) throw err;
    return count as number;
  }

  /**
   * Enforces the minimum delay between consecutive emails sent by the same sender.
   * If an email was sent recently, sleeps for the remainder of minDelayMs.
   */
  public async applyInterEmailDelay(
    senderId: string,
    minDelayMs: number
  ): Promise<number> {
    if (minDelayMs <= 0) return 0;

    const lastSentKey = this.getLastSentKey(senderId);
    const lastSentStr = await this.redis.get(lastSentKey);

    let waitedMs = 0;
    if (lastSentStr) {
      const lastSentTime = parseInt(lastSentStr, 10);
      const elapsed = Date.now() - lastSentTime;

      if (elapsed < minDelayMs) {
        waitedMs = minDelayMs - elapsed;
        await new Promise((resolve) => setTimeout(resolve, waitedMs));
      }
    }

    // Mark current timestamp as last sent
    await this.redis.set(lastSentKey, Date.now().toString(), "EX", 3600);
    return waitedMs;
  }

  /**
   * Closes underlying Redis connection.
   */
  public async disconnect(): Promise<void> {
    await this.redis.quit();
  }
}
