import { createEmailWorker } from "@repo/queue";
import { config } from "./config.js";
import { processEmailJob, rateLimiter, emailQueue } from "./processor.js";
import { elasticsearchService } from "./services/elasticsearch.js";

async function main() {
  console.log("==================================================");
  console.log("🚀 Starting Email Job Scheduler Worker");
  console.log(`📡 Environment: ${config.nodeEnv}`);
  console.log(`⚡ Concurrency: ${config.workerConcurrency}`);
  console.log(`🔍 Elasticsearch: ${config.elasticsearchNode}`);
  console.log("==================================================");

  // Initialize Elasticsearch index if reachable
  await elasticsearchService.initIndex();

  // Create BullMQ Worker
  const worker = createEmailWorker(processEmailJob, {
    concurrency: config.workerConcurrency,
  });

  worker.on("ready", () => {
    console.log("[Worker] BullMQ Worker is ready and actively consuming jobs.");
  });

  worker.on("active", (job) => {
    console.log(`[Worker] Job ${job.id} started processing.`);
  });

  worker.on("completed", (job, result) => {
    console.log(
      `[Worker] Job ${job.id} completed. Result: ${
        result.success ? "Success" : result.error
      }`
    );
  });

  worker.on("failed", (job, err) => {
    console.error(`[Worker] Job ${job?.id} failed with error: ${err.message}`);
  });

  worker.on("error", (err) => {
    console.error("[Worker] Fatal error in BullMQ worker:", err);
  });

  // Graceful shutdown handling
  let isShuttingDown = false;

  async function shutdown(signal: string) {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`\n[Worker] Received ${signal}. Initiating graceful shutdown...`);

    try {
      console.log("[Worker] Closing BullMQ worker...");
      await worker.close();

      console.log("[Worker] Closing BullMQ queue connection...");
      await emailQueue.close();

      console.log("[Worker] Closing Redis rate limiter connection...");
      await rateLimiter.disconnect();

      console.log("[Worker] Closing Elasticsearch client...");
      await elasticsearchService.close();

      console.log("[Worker] Graceful shutdown completed cleanly. Goodbye! 👋");
      process.exit(0);
    } catch (err: any) {
      console.error("[Worker] Error during shutdown:", err.message);
      process.exit(1);
    }
  }

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((err) => {
  console.error("[Worker] Fatal bootstrap error:", err);
  process.exit(1);
});
