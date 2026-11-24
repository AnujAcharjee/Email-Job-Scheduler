import dotenv from "dotenv";

dotenv.config({ path: "../../.env" });

export const config = {
  port: Number(process.env.PORT) || 4000,
  clientUrl: process.env.CLIENT_URL || "http://localhost:3000",
  jwtSecret: process.env.JWT_SECRET || "email-scheduler-jwt-secret-dev-key",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  googleClientId: process.env.GOOGLE_CLIENT_ID || "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
  elasticsearchNode: process.env.ELASTICSEARCH_NODE || "http://localhost:9200",
  elasticsearchIndex: process.env.ELASTICSEARCH_INDEX || "emails",
  isProduction: process.env.NODE_ENV === "production",
};
