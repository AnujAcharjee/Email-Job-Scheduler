import express, { type Request, type Response } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { config } from "./config.js";
import { authRouter } from "./routes/auth.js";
import { emailsRouter } from "./routes/emails.js";
import { slackRouter } from "./routes/slack.js";
import { queueRouter } from "./routes/queue.js";

const app = express();

app.use(
  cors({
    origin: config.clientUrl,
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json());

// Health check route
app.get("/health", (_req: Request, res: Response) => {
  res.status(200).json({
    status: "ok",
    timestamp: new Date().toISOString(),
    service: "api",
  });
});

// Authentication routes
app.use("/auth", authRouter);

// Email scheduling routes
app.use("/emails", emailsRouter);

// Slack integration routes
app.use("/slack", slackRouter);

// Live BullMQ Queue monitoring routes
app.use("/queue", queueRouter);

app.listen(config.port, () => {
  console.log(`[api] Server running on http://localhost:${config.port}`);
});

export default app;
