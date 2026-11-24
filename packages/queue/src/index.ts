import {
  Queue,
  Worker,
  QueueEvents,
  Job,
  type QueueOptions,
  type WorkerOptions,
  type ConnectionOptions,
} from "bullmq";
import { redisConnectionOptions } from "@repo/redis";
import type { EmailJobData, EmailJobResult } from "./types.js";

export const EMAIL_QUEUE_NAME = "email-dispatch-queue";

// Cast redis options to BullMQ's ConnectionOptions
const bullConnectionOptions = redisConnectionOptions as ConnectionOptions;

/**
 * Creates or gets the email queue instance for producers (API server).
 */
export function createEmailQueue(options?: Partial<QueueOptions>): Queue<EmailJobData, EmailJobResult> {
  return new Queue<EmailJobData, EmailJobResult>(EMAIL_QUEUE_NAME, {
    connection: bullConnectionOptions,
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 5000,
      },
      removeOnComplete: {
        count: 1000, // Keep last 1000 completed jobs in Redis for audit/stats
      },
      removeOnFail: {
        count: 5000, // Keep last 5000 failed jobs for debugging
      },
    },
    ...options,
  });
}

/**
 * Creates an Email Worker to process scheduled email jobs.
 */
export function createEmailWorker(
  processor: (job: Job<EmailJobData, EmailJobResult>) => Promise<EmailJobResult>,
  options?: Partial<WorkerOptions>
): Worker<EmailJobData, EmailJobResult> {
  return new Worker<EmailJobData, EmailJobResult>(
    EMAIL_QUEUE_NAME,
    processor,
    {
      connection: bullConnectionOptions,
      concurrency: 5, // Default worker concurrency
      ...options,
    }
  );
}

/**
 * Creates QueueEvents listener for listening to queue lifecycle events.
 */
export function createEmailQueueEvents(): QueueEvents {
  return new QueueEvents(EMAIL_QUEUE_NAME, {
    connection: bullConnectionOptions,
  });
}

export * from "./types.js";
export { Queue, Worker, QueueEvents, Job } from "bullmq";
