import test from "node:test";
import assert from "node:assert/strict";
import { RateLimiterService } from "../src/services/rate-limiter.js";

test("RateLimiter: tracks and enforces hourly limits in Redis", async () => {
  const rateLimiter = new RateLimiterService();
  const testSenderId = `test-sender-${Date.now()}`;
  const limit = 3;

  try {
    // Initial check - should be allowed with count 0
    let check = await rateLimiter.checkRateLimit(testSenderId, limit);
    assert.strictEqual(check.allowed, true);
    assert.strictEqual(check.currentCount, 0);

    // Increment 3 times
    await rateLimiter.incrementCount(testSenderId);
    await rateLimiter.incrementCount(testSenderId);
    await rateLimiter.incrementCount(testSenderId);

    // Now check should be blocked
    check = await rateLimiter.checkRateLimit(testSenderId, limit);
    assert.strictEqual(check.allowed, false);
    assert.strictEqual(check.currentCount, 3);
    assert.ok(check.retryAfterMs && check.retryAfterMs > 0, "Expected retryAfterMs calculation");

    // Inter-email delay verification
    const startTime = Date.now();
    await rateLimiter.applyInterEmailDelay(testSenderId, 200);
    const firstWait = Date.now() - startTime;
    assert.ok(firstWait >= 0);

    // Immediate second call should enforce remaining delay
    const startSecond = Date.now();
    const waitedMs = await rateLimiter.applyInterEmailDelay(testSenderId, 200);
    const totalSecond = Date.now() - startSecond;
    assert.ok(totalSecond >= 100, `Expected delay wait, waited ${totalSecond}ms (waitedMs: ${waitedMs})`);
  } finally {
    await rateLimiter.disconnect();
  }
});
