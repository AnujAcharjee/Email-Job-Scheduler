import { Router, type Request, type Response } from "express";
import { createEmailQueue } from "@repo/queue";
import { requireAuth } from "../middleware/auth.js";

export const queueRouter = Router();
const emailQueue = createEmailQueue();

/**
 * GET /queue/status
 * Returns real-time metrics of the BullMQ email dispatch queue:
 * active, waiting, delayed, completed, failed states, pause status, and worker count
 */
queueRouter.get("/status", requireAuth, async (_req: Request, res: Response): Promise<void> => {
  try {
    const [counts, isPaused, workers] = await Promise.all([
      emailQueue.getJobCounts("active", "waiting", "delayed", "completed", "failed"),
      emailQueue.isPaused(),
      emailQueue.getWorkers(),
    ]);

    const waiting = counts.waiting || 0;
    const active = counts.active || 0;
    const delayed = counts.delayed || 0;
    const completed = counts.completed || 0;
    const failed = counts.failed || 0;

    res.status(200).json({
      success: true,
      queue: {
        name: emailQueue.name,
        isPaused,
        counts: {
          waiting,
          active,
          delayed,
          completed,
          failed,
          total: waiting + active + delayed + completed + failed,
        },
        workerCount: workers.length,
      },
    });
  } catch (error: any) {
    console.error("[Queue] Failed to retrieve queue metrics:", error);
    res.status(500).json({
      success: false,
      error: error.message || "Failed to fetch queue metrics",
    });
  }
});

/**
 * GET /queue/delayed
 * Retrieves list of currently delayed scheduled jobs
 */
queueRouter.get("/delayed", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const start = Number(req.query.start) || 0;
    const end = Number(req.query.end) || 20;

    const delayedJobs = await emailQueue.getDelayed(start, end);

    const jobs = delayedJobs.map((job) => ({
      id: job.id,
      name: job.name,
      emailId: job.data.emailId,
      recipient: job.data.recipient,
      subject: job.data.subject,
      delay: job.delay,
      timestamp: job.timestamp,
      attemptsMade: job.attemptsMade,
    }));

    res.status(200).json({
      success: true,
      count: jobs.length,
      jobs,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || "Failed to fetch delayed jobs" });
  }
});
