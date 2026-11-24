import { defineConfig } from "drizzle-kit";
import dotenv from "dotenv";

dotenv.config({ path: "../../.env" });

const dbUrl = process.env.DATABASE_URL?.trim();
if (!dbUrl) {
  throw new Error("[Drizzle Config Error] Missing required critical environment variable: DATABASE_URL");
}

export default defineConfig({
  schema: "./src/schema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: dbUrl.replace(/[?&]schema=[^&]+/, "").replace(/\?$/, ""),
  },
});
