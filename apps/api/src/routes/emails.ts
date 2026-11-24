import { Router, type Request, type Response } from "express";
import { db, emails, senders, eq, and } from "@repo/db";
import { createEmailQueue } from "@repo/queue";
import { ScheduleEmailRequestSchema, BulkScheduleEmailRequestSchema } from "@repo/types";
import { requireAuth } from "../middleware/auth.js";

export const emailsRouter = Router();

// Lazy-initialized BullMQ queue instance
const emailQueue = createEmailQueue();

/**
 * Helper to calculate delay in ms from a scheduledAt ISO string or explicit delayMs
 */
function calculateJobDelay(scheduledAt?: string | null, delayMs?: number | null): number {
  if (delayMs && delayMs > 0) {
    return delayMs;
  }
  if (scheduledAt) {
    const scheduledTime = new Date(scheduledAt).getTime();
    const now = Date.now();
    const diff = scheduledTime - now;
    return diff > 0 ? diff : 0;
  }
  return 0;
}

/**
 * POST /emails/schedule
 * Schedules a single email dispatch:
 * 1. Validates recipient and payload with Zod
 * 2. Persists the record in PostgreSQL with status PENDING/SCHEDULED
 * 3. Enqueues a delayed job in BullMQ with unique jobId for idempotency
 */
emailsRouter.post("/schedule", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const validation = ScheduleEmailRequestSchema.safeParse(req.body);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        error: validation.error.errors[0]?.message || "Invalid email payload",
      });
      return;
    }

    const data = validation.data;
    const userId = req.user!.id;

    // Check sender account or create default Ethereal sender
    const existingSenders = await db
      .select()
      .from(senders)
      .where(and(eq(senders.userId, userId), eq(senders.email, data.sender)))
      .limit(1);

    let sender = existingSenders[0];
    if (!sender) {
      const [newSender] = await db
        .insert(senders)
        .values({
          userId,
          email: data.sender,
          name: data.sender.split("@")[0],
          provider: "ETHEREAL",
          hourlyLimit: 50,
          minDelayMs: 2000,
          isActive: true,
        })
        .returning();
      sender = newSender;
    }

    const delay = calculateJobDelay(data.scheduledAt, data.delayMs);
    const initialStatus = delay > 0 ? "SCHEDULED" : "PENDING";
    const scheduledDate = data.scheduledAt
      ? new Date(data.scheduledAt)
      : delay > 0
      ? new Date(Date.now() + delay)
      : new Date();

    // 1. Persist email record in PostgreSQL
    const [emailRecord] = await db
      .insert(emails)
      .values({
        userId,
        senderId: sender?.id || null,
        senderEmail: data.sender,
        recipient: data.recipient,
        subject: data.subject,
        body: data.body,
        status: initialStatus,
        scheduledAt: scheduledDate,
        metadata: data.metadata || null,
      })
      .returning();

    if (!emailRecord) {
      res.status(500).json({ success: false, error: "Failed to persist email record" });
      return;
    }

    // 2. Enqueue in BullMQ with jobId = emailRecord.id for strict idempotency
    const job = await emailQueue.add(
      "dispatch-email",
      {
        emailId: emailRecord.id,
        sender: emailRecord.senderEmail,
        recipient: emailRecord.recipient,
        subject: emailRecord.subject,
        body: emailRecord.body,
        scheduledAt: emailRecord.scheduledAt?.toISOString(),
        metadata: (emailRecord.metadata as Record<string, unknown>) || undefined,
      },
      {
        jobId: emailRecord.id,
        delay,
      }
    );

    // 3. Update email record with BullMQ jobId
    await db
      .update(emails)
      .set({ jobId: job.id })
      .where(eq(emails.id, emailRecord.id));

    res.status(201).json({
      success: true,
      message: delay > 0 ? "Email scheduled successfully" : "Email queued for dispatch",
      email: {
        ...emailRecord,
        jobId: job.id,
      },
    });
  } catch (error: any) {
    console.error("[Emails] Scheduling failed:", error);
    res.status(500).json({
      success: false,
      error: error.message || "Failed to schedule email",
    });
  }
});

/**
 * POST /emails/bulk-schedule
 * Bulk schedules up to 1000 emails (e.g. from CSV file upload)
 */
emailsRouter.post("/bulk-schedule", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const validation = BulkScheduleEmailRequestSchema.safeParse(req.body);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        error: validation.error.errors[0]?.message || "Invalid bulk email payload",
      });
      return;
    }

    const { emails: items } = validation.data;
    const userId = req.user!.id;
    const scheduledResults = [];

    for (const data of items) {
      const delay = calculateJobDelay(data.scheduledAt, data.delayMs);
      const initialStatus = delay > 0 ? "SCHEDULED" : "PENDING";
      const scheduledDate = data.scheduledAt
        ? new Date(data.scheduledAt)
        : delay > 0
        ? new Date(Date.now() + delay)
        : new Date();

      const [emailRecord] = await db
        .insert(emails)
        .values({
          userId,
          senderEmail: data.sender,
          recipient: data.recipient,
          subject: data.subject,
          body: data.body,
          status: initialStatus,
          scheduledAt: scheduledDate,
          metadata: data.metadata || null,
        })
        .returning();

      if (emailRecord) {
        const job = await emailQueue.add(
          "dispatch-email",
          {
            emailId: emailRecord.id,
            sender: emailRecord.senderEmail,
            recipient: emailRecord.recipient,
            subject: emailRecord.subject,
            body: emailRecord.body,
            scheduledAt: emailRecord.scheduledAt?.toISOString(),
            metadata: (emailRecord.metadata as Record<string, unknown>) || undefined,
          },
          {
            jobId: emailRecord.id,
            delay,
          }
        );

        await db.update(emails).set({ jobId: job.id }).where(eq(emails.id, emailRecord.id));
        scheduledResults.push({ id: emailRecord.id, recipient: emailRecord.recipient, jobId: job.id });
      }
    }

    res.status(201).json({
      success: true,
      message: `Successfully scheduled ${scheduledResults.length} emails`,
      count: scheduledResults.length,
      emails: scheduledResults,
    });
  } catch (error: any) {
    console.error("[Emails] Bulk scheduling failed:", error);
    res.status(500).json({
      success: false,
      error: error.message || "Failed to process bulk scheduling",
    });
  }
});
