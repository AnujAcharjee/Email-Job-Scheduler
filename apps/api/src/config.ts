import dotenv from "dotenv";
import path from "path";
import fs from "fs";

// Load .env reliably whether started from root, apps/api, or turborepo
const candidatePaths = [
  path.resolve(process.cwd(), ".env"),
  path.resolve(process.cwd(), "../../.env"),
  path.resolve(process.cwd(), "../.env"),
];
for (const p of candidatePaths) {
  if (fs.existsSync(p)) {
    dotenv.config({ path: p });
    break;
  }
}

// Sanitize CLOUDINARY_URL if user copied with 'CLOUDINARY_URL=' prefix
if (process.env.CLOUDINARY_URL) {
  let cleaned = process.env.CLOUDINARY_URL.trim();
  if (cleaned.startsWith("CLOUDINARY_URL=")) {
    cleaned = cleaned.replace(/^CLOUDINARY_URL=/, "");
  }
  process.env.CLOUDINARY_URL = cleaned;
}

// Helper to enforce critical secrets and URLs without fallback defaults
function requireEnv(key: string): string {
  const value = process.env[key]?.trim();
  if (!value) {
    throw new Error(`[Config Error] Missing required critical environment variable: ${key}`);
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT) || 4000,
  clientUrl: process.env.CLIENT_URL || "http://localhost:3000",
  jwtSecret: requireEnv("JWT_SECRET"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  googleClientId: process.env.GOOGLE_CLIENT_ID || "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
  slackClientId: process.env.SLACK_CLIENT_ID || "",
  slackClientSecret: process.env.SLACK_CLIENT_SECRET || "",
  slackRedirectUri: process.env.SLACK_REDIRECT_URI || "",
  elasticsearchNode: process.env.ELASTICSEARCH_NODE || "http://localhost:9200",
  elasticsearchIndex: process.env.ELASTICSEARCH_INDEX || "emails",
  cloudinaryUrl: requireEnv("CLOUDINARY_URL"),
  isProduction: process.env.NODE_ENV === "production",
};
