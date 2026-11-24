import test from "node:test";
import assert from "node:assert/strict";
import { db, dbClient, users, senders, emails, emailLogs, eq } from "@repo/db";
import type { Job } from "bullmq";
import { processEmailJob, rateLimiter, emailQueue } from "../src/processor.js";
import type { EmailJobData, EmailJobResult } from "@repo/queue";

test("Processor: processes email job with idempotency and database persistence", async () => {
  const timestamp = Date.now();
  const testGoogleId = `test-worker-${timestamp}`;

  // 1. Setup test user
  const [testUser] = await db
    .insert(users)
    .values({
      googleId: testGoogleId,
      email: `worker-tester-${timestamp}@example.com`,
      name: "Worker Tester",
    })
    .returning();

  assert.ok(testUser, "Failed to create test user");

  // 2. Setup test sender
  const [testSender] = await db
    .insert(senders)
    .values({
      userId: testUser.id,
      email: `sender-${timestamp}@ethereal.email`,
      name: "Ethereal Sender",
      provider: "ETHEREAL",
      hourlyLimit: 10,
      minDelayMs: 100,
    })
    .returning();

  assert.ok(testSender, "Failed to create test sender");

  // 3. Setup test email
  const [testEmail] = await db
    .insert(emails)
    .values({
      userId: testUser.id,
      senderEmail: testSender.email,
      recipient: `recipient-${timestamp}@ethereal.email`,
      subject: "E2E Worker Dispatch Test",
      body: "<p>Automated test payload from BullMQ processor</p>",
      status: "SCHEDULED",
    })
    .returning();

  assert.ok(testEmail, "Failed to create test email");

  try {
    const mockJob = {
      id: `mock-job-${timestamp}`,
      name: "dispatch-email",
      data: {
        emailId: testEmail.id,
        sender: testSender.email,
        recipient: testEmail.recipient,
        subject: testEmail.subject,
        body: testEmail.body,
      },
      opts: { attempts: 3 },
      attemptsMade: 0,
    } as unknown as Job<EmailJobData, EmailJobResult>;

    // 4. Execute processor
    const result = await processEmailJob(mockJob);

    assert.strictEqual(result.success, true, "Job dispatch should succeed");
    assert.ok(result.messageId, "Message ID should be returned");
    assert.ok(result.previewUrl, "Preview URL should be returned");

    // 5. Verify database record
    const [updatedEmail] = await db
      .select()
      .from(emails)
      .where(eq(emails.id, testEmail.id))
      .limit(1);

    assert.ok(updatedEmail);
    assert.strictEqual(updatedEmail.status, "SENT");
    assert.ok(updatedEmail.sentAt, "sentAt must be populated");
    assert.ok(
      (updatedEmail.metadata as any)?.previewUrl,
      "previewUrl must be in metadata"
    );

    // 6. Test Idempotency: re-running with the same email should skip without duplicate dispatch
    const idempotentResult = await processEmailJob(mockJob);
    assert.strictEqual(idempotentResult.success, true);

    // 7. Verify audit logs
    const logs = await db
      .select()
      .from(emailLogs)
      .where(eq(emailLogs.emailId, testEmail.id));

    assert.ok(logs.length >= 1, "Expected audit logs to be created");
    assert.strictEqual(logs[0]?.status, "SENT");
  } finally {
    // Cleanup created records (cascade deletes emails, logs, senders)
    await db.delete(users).where(eq(users.id, testUser.id));
    await rateLimiter.disconnect();
    await emailQueue.close();
    await dbClient.end();
  }
});
