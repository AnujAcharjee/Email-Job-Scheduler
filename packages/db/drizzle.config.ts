import { defineConfig } from "drizzle-kit";
import dotenv from "dotenv";

dotenv.config({ path: "../../.env" });

export default defineConfig({
  schema: "./src/schema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: (process.env.DATABASE_URL || "postgresql://postgres:postgrespassword@localhost:5432/email_scheduler")
      .replace(/[?&]schema=[^&]+/, "")
      .replace(/\?$/, ""),
  },
});
