import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load root .env
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });
dotenv.config();

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
  throw new Error("[Worker Config Error] Missing required critical environment variable: DATABASE_URL");
}

export const config = {
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction: process.env.NODE_ENV === "production",
  databaseUrl,
  redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
  redisHost: process.env.REDIS_HOST || "localhost",
  redisPort: parseInt(process.env.REDIS_PORT || "6379", 10),
  workerConcurrency: parseInt(process.env.WORKER_CONCURRENCY || "5", 10),
  elasticsearchNode: process.env.ELASTICSEARCH_NODE || "http://localhost:9200",
  elasticsearchIndex: process.env.ELASTICSEARCH_INDEX || "emails",
  defaultSenderEmail: process.env.DEFAULT_SENDER_EMAIL || "scheduler@ethereal.email",
};
