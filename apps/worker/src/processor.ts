import type { Job } from "bullmq";
import {
  db,
  emails,
  senders,
  emailLogs,
  eq,
} from "@repo/db";
import {
  createEmailQueue,
  type EmailJobData,
  type EmailJobResult,
} from "@repo/queue";
import { RateLimiterService } from "./services/rate-limiter.js";
import { sendEmail } from "./services/mailer.js";
import { SlackAlertService } from "./services/slack.js";
import { elasticsearchService } from "./services/elasticsearch.js";

const rateLimiter = new RateLimiterService();
const emailQueue = createEmailQueue();

/**
 * BullMQ Job Processor for email dispatches.
 * Implements:
 * 1. Database loading of email and sender
 * 2. Idempotency checks (skip already SENT)
 * 3. Rate limiting and safe rescheduling (no job drops)
 * 4. Inter-email delay enforcement
 * 5. Ethereal SMTP dispatching
 * 6. DB status and audit log updates
 * 7. Elasticsearch indexing
 * 8. Slack alerts for rate limits and failures
 * 9. Safe retries without duplicate dispatches
 */
export async function processEmailJob(
  job: Job<EmailJobData, EmailJobResult>
): Promise<EmailJobResult> {
  const { emailId } = job.data;
  console.log(`[Worker] Processing email job ${job.id} for email ID: ${emailId}`);

  // 1. Load email details from PostgreSQL
  const [emailRecord] = await db
    .select()
    .from(emails)
    .where(eq(emails.id, emailId))
    .limit(1);

  if (!emailRecord) {
    console.warn(`[Worker] Email record ${emailId} not found in database. Skipping.`);
    return {
      success: false,
      error: `Email record ${emailId} not found`,
      sentAt: new Date().toISOString(),
    };
  }

  // 2. Idempotency check: skip if already sent
  if (emailRecord.status === "SENT") {
    console.log(`[Worker] Email ${emailId} is already marked as SENT. Skipping (idempotent).`);
    return {
      success: true,
      sentAt: emailRecord.sentAt ? emailRecord.sentAt.toISOString() : new Date().toISOString(),
    };
  }

  // Transition to PROCESSING
  await db
    .update(emails)
    .set({
      status: "PROCESSING",
      updatedAt: new Date(),
    })
    .where(eq(emails.id, emailRecord.id));

  // Load sender details
  const [senderRecord] = await db
    .select()
    .from(senders)
    .where(eq(senders.email, emailRecord.senderEmail))
    .limit(1);

  const senderId = senderRecord ? senderRecord.id : emailRecord.senderEmail;
  const hourlyLimit = senderRecord ? senderRecord.hourlyLimit : 50;
  const minDelayMs = senderRecord ? senderRecord.minDelayMs : 2000;

  // 3. Atomically reserve slot in sender's hourly limit (prevents concurrency race conditions)
  const rateLimitStatus = await rateLimiter.reserveRateLimit(senderId, hourlyLimit);

  if (!rateLimitStatus.allowed) {
    const retryAfterMs = rateLimitStatus.retryAfterMs || 60000;
    console.warn(
      `[Worker] Sender ${emailRecord.senderEmail} reached hourly limit (${rateLimitStatus.currentCount}/${hourlyLimit}). Rescheduling job in ${retryAfterMs}ms.`
    );

    // Update email status to RATE_LIMITED and set new rescheduledAt time
    await db
      .update(emails)
      .set({
        status: "RATE_LIMITED",
        scheduledAt: new Date(Date.now() + retryAfterMs),
        updatedAt: new Date(),
      })
      .where(eq(emails.id, emailRecord.id));

    // Audit log
    await db.insert(emailLogs).values({
      emailId: emailRecord.id,
      status: "RATE_LIMITED",
      message: `Hourly rate limit exceeded (${rateLimitStatus.currentCount}/${hourlyLimit}). Rescheduled in ${Math.round(retryAfterMs / 1000)}s`,
      details: {
        currentCount: rateLimitStatus.currentCount,
        hourlyLimit,
        rescheduledDelayMs: retryAfterMs,
      },
    });

    // Send Slack Alert
    await SlackAlertService.sendRateLimitAlert({
      userId: emailRecord.userId,
      senderEmail: emailRecord.senderEmail,
      hourlyLimit,
      currentCount: rateLimitStatus.currentCount,
      rescheduledDelayMs: retryAfterMs,
    });

    // Reschedule in BullMQ with delay - do not drop the email job
    await emailQueue.add(job.name, job.data, {
      delay: retryAfterMs,
      jobId: `${emailRecord.id}-rescheduled-${Date.now()}`,
    });

    return {
      success: false,
      error: `Sender rate limit exceeded. Job rescheduled with ${retryAfterMs}ms delay.`,
      sentAt: new Date().toISOString(),
    };
  }

  // 4. Apply inter-email delay
  await rateLimiter.applyInterEmailDelay(senderId, minDelayMs);

  try {
    const metadata = (emailRecord.metadata || {}) as Record<string, any>;
    const rawAttachments = Array.isArray(metadata.attachments)
      ? metadata.attachments
      : Array.isArray(job.data.metadata?.attachments)
      ? job.data.metadata.attachments
      : [];

    const attachments = rawAttachments.map((att: any) => ({
      filename: att.filename || att.name || "attachment",
      path: att.url || att.path,
      contentType: att.contentType || att.type,
    }));

    if (attachments.length > 0) {
      console.log(
        `[Worker] Email ${emailRecord.id} has ${attachments.length} attachment(s):`,
        attachments.map((a) => a.filename).join(", ")
      );
    }

    // 5. Send email via Ethereal SMTP with attachments
    const mailResult = await sendEmail({
      from: emailRecord.senderEmail,
      to: emailRecord.recipient,
      subject: emailRecord.subject,
      body: emailRecord.body,
      attachments: attachments.length > 0 ? attachments : undefined,
      smtpConfig: senderRecord
        ? {
            host: senderRecord.smtpHost,
            port: senderRecord.smtpPort,
            user: senderRecord.smtpUser,
            pass: senderRecord.smtpPass,
            secure: senderRecord.smtpSecure,
          }
        : undefined,
    });

    const sentAt = new Date();
    const previewUrl =
      typeof mailResult.previewUrl === "string" ? mailResult.previewUrl : undefined;

    // 6. Update PostgreSQL status to SENT
    await db
      .update(emails)
      .set({
        status: "SENT",
        sentAt,
        errorMessage: null,
        metadata: {
          ...(typeof emailRecord.metadata === "object" && emailRecord.metadata !== null
            ? emailRecord.metadata
            : {}),
          messageId: mailResult.messageId,
          previewUrl: previewUrl || null,
        },
        updatedAt: new Date(),
      })
      .where(eq(emails.id, emailRecord.id));

    // Audit log
    await db.insert(emailLogs).values({
      emailId: emailRecord.id,
      status: "SENT",
      message: `Dispatched successfully to ${emailRecord.recipient}`,
      details: {
        messageId: mailResult.messageId,
        previewUrl,
      },
    });

    // 7. Index in Elasticsearch
    await elasticsearchService.indexEmail({
      emailId: emailRecord.id,
      userId: emailRecord.userId,
      senderId: senderRecord?.id,
      senderEmail: emailRecord.senderEmail,
      recipient: emailRecord.recipient,
      subject: emailRecord.subject,
      bodySnippet: emailRecord.body.slice(0, 300),
      status: "SENT",
      sentAt,
      previewUrl,
      metadata: emailRecord.metadata as Record<string, any>,
      indexedAt: new Date().toISOString(),
    });

    console.log(
      `[Worker] Email ${emailId} dispatched successfully! Message ID: ${mailResult.messageId}${
        previewUrl ? ` | Preview: ${previewUrl}` : ""
      }`
    );

    return {
      success: true,
      messageId: mailResult.messageId,
      previewUrl,
      sentAt: sentAt.toISOString(),
    };
  } catch (error: any) {
    console.error(`[Worker] Error sending email ${emailId}:`, error);

    // Rollback atomic rate limit reservation on failure so failed sends don't eat quota
    try {
      await rateLimiter.decrementCount(senderId);
    } catch (err: any) {
      console.warn(`[Worker] Failed to decrement rate limit counter on error:`, err.message);
    }

    const isFinalAttempt =
      (job.attemptsMade || 0) + 1 >= (job.opts.attempts || 3);

    // If final attempt has been reached, mark as permanently FAILED
    if (isFinalAttempt) {
      await db
        .update(emails)
        .set({
          status: "FAILED",
          errorMessage: error.message || "Failed to dispatch email",
          updatedAt: new Date(),
        })
        .where(eq(emails.id, emailRecord.id));

      await db.insert(emailLogs).values({
        emailId: emailRecord.id,
        status: "FAILED",
        message: `Permanent delivery failure: ${error.message}`,
        details: {
          attemptsMade: job.attemptsMade + 1,
          error: error.message,
        },
      });

      // Index failure in Elasticsearch
      await elasticsearchService.indexEmail({
        emailId: emailRecord.id,
        userId: emailRecord.userId,
        senderId: senderRecord?.id,
        senderEmail: emailRecord.senderEmail,
        recipient: emailRecord.recipient,
        subject: emailRecord.subject,
        bodySnippet: emailRecord.body.slice(0, 300),
        status: "FAILED",
        failedReason: error.message,
        metadata: emailRecord.metadata as Record<string, any>,
        indexedAt: new Date().toISOString(),
      });

      // Send Slack failure notification
      await SlackAlertService.sendFailureAlert({
        userId: emailRecord.userId,
        emailId: emailRecord.id,
        recipient: emailRecord.recipient,
        subject: emailRecord.subject,
        errorMessage: error.message || "Unknown error",
      });
    }

    // Rethrow to trigger BullMQ retry logic
    throw error;
  }
}

export { rateLimiter, emailQueue };
