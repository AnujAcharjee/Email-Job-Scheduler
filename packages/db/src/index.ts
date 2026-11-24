import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import path from "node:path";
import dotenv from "dotenv";
import * as schema from "./schema/index.js";

// Attempt to load .env if not yet loaded in environment
if (!process.env.DATABASE_URL) {
  dotenv.config();
  dotenv.config({ path: path.resolve(process.cwd(), ".env") });
  dotenv.config({ path: path.resolve(process.cwd(), "../../.env") });
}

const rawUrl = process.env.DATABASE_URL?.trim();
if (!rawUrl) {
  throw new Error("[Database Error] Missing required critical environment variable: DATABASE_URL");
}

// Strip ?schema=... parameter if present (Prisma convention causes Postgres GUC error in postgres-js)
const connectionString = rawUrl.replace(/[?&]schema=[^&]+/, "").replace(/\?$/, "");

// Connection pool for queries across apps and background workers
const client = postgres(connectionString, {
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
});

export const db = drizzle(client, { schema });

export * from "./schema/index.js";
export * from "drizzle-orm";
export { client as dbClient };
