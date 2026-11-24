import express, { type Request, type Response } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { config } from "./config.js";
import { requestLogger, notFoundHandler, errorHandler } from "./middleware/error.js";
import { authRouter } from "./routes/auth.js";
import { emailsRouter } from "./routes/emails.js";
import { slackRouter } from "./routes/slack.js";
import { queueRouter } from "./routes/queue.js";
import { templatesRouter } from "./routes/templates.js";
import { sendersRouter } from "./routes/senders.js";
import { elasticsearchService } from "./services/elasticsearch.js";

const app = express();

// Strictly allow only the configured frontend port
const clientUrl = config.clientUrl || "http://localhost:3000";
const allowedOrigins = [
  clientUrl,
  clientUrl.includes("localhost")
    ? clientUrl.replace("localhost", "127.0.0.1")
    : clientUrl.replace("127.0.0.1", "localhost"),
];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));
app.use(requestLogger);

// Health check route
app.get("/health", (_req: Request, res: Response) => {
  res.status(200).json({
    status: "ok",
    timestamp: new Date().toISOString(),
    service: "api",
  });
});

// API Documentation / sitemap route
app.get("/docs", (_req: Request, res: Response) => {
  res.status(200).json({
    service: "Email Job Scheduler REST API",
    version: "1.0.0",
    endpoints: {
      health: "GET /health",
      auth: {
        googleLogin: "POST /auth/google",
        me: "GET /auth/me",
        logout: "POST /auth/logout",
      },
      emails: {
        schedule: "POST /emails/schedule",
        bulkSchedule: "POST /emails/bulk-schedule",
        list: "GET /emails",
        scheduled: "GET /emails/scheduled",
        sent: "GET /emails/sent",
        failed: "GET /emails/failed",
        stats: "GET /emails/stats",
        search: "GET /emails/search?q={query}",
        detail: "GET /emails/:id",
      },
      slack: {
        status: "GET /slack/status",
        connect: "POST /slack/connect",
        test: "POST /slack/test",
        disconnect: "POST /slack/disconnect",
        callback: "GET /slack/callback",
      },
      queue: {
        status: "GET /queue/status",
        delayed: "GET /queue/delayed",
      },
      templates: {
        list: "GET /templates",
        create: "POST /templates",
        detail: "GET /templates/:id",
        update: "PUT /templates/:id",
        delete: "DELETE /templates/:id",
      },
    },
  });
});

// App routers
app.use("/auth", authRouter);
app.use("/emails", emailsRouter);
app.use("/slack", slackRouter);
app.use("/queue", queueRouter);
app.use("/templates", templatesRouter);
app.use("/senders", sendersRouter);

// 404 & Centralized Error Handler
app.use(notFoundHandler);
app.use(errorHandler);

app.listen(config.port, async () => {
  console.log(`[api] Server running on http://localhost:${config.port}`);
  await elasticsearchService.initIndex();
});

export default app;
