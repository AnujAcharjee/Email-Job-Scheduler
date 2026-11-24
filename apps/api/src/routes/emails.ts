import { Router, type Request, type Response } from "express";
import {
  db,
  emails,
  senders,
  eq,
  and,
  desc,
  count,
  ilike,
  or,
} from "@repo/db";
import { createEmailQueue } from "@repo/queue";
import { elasticsearchService } from "../services/elasticsearch.js";
import {
  ScheduleEmailRequestSchema,
  BulkScheduleEmailRequestSchema,
  EmailQueryFilterSchema,
  type EmailStatus,
} from "@repo/types";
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
 * Common handler for querying and paginating email records
 */
async function fetchUserEmails(
  userId: string,
  filter: { status?: EmailStatus | null; search?: string | null; page?: number; limit?: number }
) {
  const page = filter.page || 1;
  const limit = filter.limit || 20;
  const offset = (page - 1) * limit;

  const conditions = [eq(emails.userId, userId)];
  if (filter.status) {
    conditions.push(eq(emails.status, filter.status));
  }
  if (filter.search && filter.search.trim().length > 0) {
    const term = `%${filter.search.trim()}%`;
    conditions.push(
      or(
        ilike(emails.recipient, term),
        ilike(emails.senderEmail, term),
        ilike(emails.subject, term),
        ilike(emails.body, term)
      )!
    );
  }

  const [items, countResult] = await Promise.all([
    db
      .select()
      .from(emails)
      .where(and(...conditions))
      .orderBy(desc(emails.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ totalCount: count(emails.id) })
      .from(emails)
      .where(and(...conditions)),
  ]);

  const total = Number(countResult[0]?.totalCount || 0);

  return {
    data: items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * POST /emails/schedule
 * Schedules a single email dispatch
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

    // 4. Index scheduled email into Elasticsearch
    await elasticsearchService.indexEmail({
      emailId: emailRecord.id,
      userId: emailRecord.userId,
      senderId: emailRecord.senderId,
      senderEmail: emailRecord.senderEmail,
      recipient: emailRecord.recipient,
      subject: emailRecord.subject,
      bodySnippet: emailRecord.body.slice(0, 300),
      status: emailRecord.status as any,
      scheduledAt: emailRecord.scheduledAt,
      metadata: emailRecord.metadata as Record<string, any>,
      indexedAt: new Date().toISOString(),
    });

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
        await elasticsearchService.indexEmail({
          emailId: emailRecord.id,
          userId: emailRecord.userId,
          senderId: emailRecord.senderId,
          senderEmail: emailRecord.senderEmail,
          recipient: emailRecord.recipient,
          subject: emailRecord.subject,
          bodySnippet: emailRecord.body.slice(0, 300),
          status: emailRecord.status as any,
          scheduledAt: emailRecord.scheduledAt,
          metadata: emailRecord.metadata as Record<string, any>,
          indexedAt: new Date().toISOString(),
        });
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

/**
 * GET /emails/stats
 * Aggregated dashboard stats for current user
 */
emailsRouter.get("/stats", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;

    const statsResult = await db
      .select({
        status: emails.status,
        count: count(emails.id),
      })
      .from(emails)
      .where(eq(emails.userId, userId))
      .groupBy(emails.status);

    const statsMap: Record<string, number> = {
      TOTAL: 0,
      SCHEDULED: 0,
      PENDING: 0,
      PROCESSING: 0,
      SENT: 0,
      FAILED: 0,
      RATE_LIMITED: 0,
    };

    let total = 0;
    for (const item of statsResult) {
      statsMap[item.status] = Number(item.count);
      total += Number(item.count);
    }
    statsMap.TOTAL = total;

    res.status(200).json({
      success: true,
      stats: statsMap,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || "Failed to fetch stats" });
  }
});

/**
 * GET /emails
 * Lists emails for user with pagination and optional status & search filter
 */
emailsRouter.get("/", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const validation = EmailQueryFilterSchema.safeParse(req.query);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        error: validation.error.errors[0]?.message || "Invalid query parameters",
      });
      return;
    }

    const { status, search, page, limit } = validation.data;
    const result = await fetchUserEmails(req.user!.id, {
      status: (status as EmailStatus) || null,
      search: search || null,
      page,
      limit,
    });

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || "Failed to list emails" });
  }
});

/**
 * GET /emails/search
 * Explicit search endpoint (alias for searching across subject, recipient, body, sender)
 */
emailsRouter.get("/search", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const search = typeof req.query.q === "string" ? req.query.q : typeof req.query.search === "string" ? req.query.search : undefined;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;

    // 1. Try Elasticsearch full-text fuzzy search first if query string is present
    if (search) {
      const esHits = await elasticsearchService.searchEmails(req.user!.id, search);
      if (esHits && esHits.length > 0) {
        res.status(200).json({
          success: true,
          source: "elasticsearch",
          query: search,
          data: esHits,
          pagination: {
            page: 1,
            limit: esHits.length,
            total: esHits.length,
            totalPages: 1,
          },
        });
        return;
      }
    }

    // 2. Fallback to PostgreSQL ILIKE search
    const result = await fetchUserEmails(req.user!.id, {
      search,
      page,
      limit,
    });

    res.status(200).json({
      success: true,
      source: "postgresql",
      query: search || "",
      ...result,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || "Search failed" });
  }
});

/**
 * GET /emails/scheduled
 * Convenience endpoint for scheduled emails
 */
emailsRouter.get("/scheduled", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const result = await fetchUserEmails(req.user!.id, { status: "SCHEDULED", page, limit });
    res.status(200).json({ success: true, ...result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || "Failed to list scheduled emails" });
  }
});

/**
 * GET /emails/sent
 * Convenience endpoint for sent emails
 */
emailsRouter.get("/sent", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const result = await fetchUserEmails(req.user!.id, { status: "SENT", page, limit });
    res.status(200).json({ success: true, ...result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || "Failed to list sent emails" });
  }
});

/**
 * GET /emails/failed
 * Convenience endpoint for failed emails
 */
emailsRouter.get("/failed", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const result = await fetchUserEmails(req.user!.id, { status: "FAILED", page, limit });
    res.status(200).json({ success: true, ...result });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || "Failed to list failed emails" });
  }
});

/**
 * GET /emails/:id
 * Retrieves a single email detail by ID
 */
emailsRouter.get("/:id", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const emailId = req.params.id;

    if (!emailId) {
      res.status(400).json({ success: false, error: "Email ID is required" });
      return;
    }

    const emailList = await db
      .select()
      .from(emails)
      .where(and(eq(emails.id, emailId as string), eq(emails.userId, userId as string)))
      .limit(1);

    const email = emailList[0];
    if (!email) {
      res.status(404).json({ success: false, error: "Email not found" });
      return;
    }

    res.status(200).json({ success: true, email });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || "Failed to fetch email" });
  }
});
