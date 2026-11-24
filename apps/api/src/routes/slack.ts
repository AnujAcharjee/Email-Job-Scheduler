import { Router, type Request, type Response } from "express";
import { db, slackConnections, eq } from "@repo/db";
import { UpsertSlackConnectionSchema, z } from "@repo/types";
import { requireAuth } from "../middleware/auth.js";
import { config } from "../config.js";

export const slackRouter = Router();

const SlackOAuthCallbackSchema = z.object({
  code: z.string().optional(),
  state: z.string().optional(),
});

/**
 * GET /slack/status
 * Returns whether current user has an active Slack connection configured
 */
slackRouter.get("/status", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const connectionList = await db
      .select({
        id: slackConnections.id,
        channelName: slackConnections.channelName,
        rateLimitAlerts: slackConnections.rateLimitAlerts,
        failureAlerts: slackConnections.failureAlerts,
        isActive: slackConnections.isActive,
        createdAt: slackConnections.createdAt,
        updatedAt: slackConnections.updatedAt,
      })
      .from(slackConnections)
      .where(eq(slackConnections.userId, userId))
      .limit(1);

    const connection = connectionList[0];
    res.status(200).json({
      success: true,
      connected: !!connection && connection.isActive,
      connection: connection || null,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || "Failed to check Slack status" });
  }
});

/**
 * POST /slack/connect
 * Manually connects or updates a Slack Incoming Webhook
 */
slackRouter.post("/connect", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const validation = UpsertSlackConnectionSchema.safeParse(req.body);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        error: validation.error.errors[0]?.message || "Invalid Slack connection payload",
      });
      return;
    }

    const { webhookUrl, channelName, rateLimitAlerts, failureAlerts } = validation.data;
    const userId = req.user!.id;

    // Check if user already has a connection record
    const existing = await db
      .select()
      .from(slackConnections)
      .where(eq(slackConnections.userId, userId))
      .limit(1);

    let connection;
    if (existing[0]) {
      const [updated] = await db
        .update(slackConnections)
        .set({
          webhookUrl,
          channelName: channelName || existing[0].channelName,
          rateLimitAlerts: rateLimitAlerts ?? existing[0].rateLimitAlerts,
          failureAlerts: failureAlerts ?? existing[0].failureAlerts,
          isActive: true,
          updatedAt: new Date(),
        })
        .where(eq(slackConnections.id, existing[0].id))
        .returning();
      connection = updated;
    } else {
      const [inserted] = await db
        .insert(slackConnections)
        .values({
          userId,
          webhookUrl,
          channelName: channelName || null,
          rateLimitAlerts: rateLimitAlerts ?? true,
          failureAlerts: failureAlerts ?? true,
          isActive: true,
        })
        .returning();
      connection = inserted;
    }

    res.status(200).json({
      success: true,
      message: "Slack webhook connected successfully",
      connection: {
        id: connection?.id,
        channelName: connection?.channelName,
        rateLimitAlerts: connection?.rateLimitAlerts,
        failureAlerts: connection?.failureAlerts,
        isActive: connection?.isActive,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || "Failed to connect Slack" });
  }
});

/**
 * POST /slack/test
 * Sends a test ping notification to user's connected Slack channel
 */
slackRouter.post("/test", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const connectionList = await db
      .select()
      .from(slackConnections)
      .where(eq(slackConnections.userId, userId))
      .limit(1);

    const connection = connectionList[0];
    if (!connection || !connection.isActive || !connection.webhookUrl) {
      res.status(400).json({ success: false, error: "No active Slack connection found" });
      return;
    }

    const response = await fetch(connection.webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: `📬 *Email Job Scheduler*: Slack integration test message successfully received! Channel: ${connection.channelName || "default"}`,
      }),
    });

    if (!response.ok) {
      res.status(502).json({ success: false, error: "Slack webhook rejected test payload" });
      return;
    }

    res.status(200).json({ success: true, message: "Slack test notification sent successfully" });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || "Failed to send test notification" });
  }
});

/**
 * POST /slack/disconnect
 * Disconnects Slack notifications for current user
 */
slackRouter.post("/disconnect", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    await db
      .update(slackConnections)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(slackConnections.userId, userId));

    res.status(200).json({
      success: true,
      message: "Slack notifications disconnected",
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || "Failed to disconnect Slack" });
  }
});

/**
 * GET /slack/callback
 * Handles OAuth callback when connecting Slack app
 */
slackRouter.get("/callback", async (req: Request, res: Response): Promise<void> => {
  const { code, state } = req.query;
  // Redirect back to dashboard integrations page with status
  res.redirect(`${config.clientUrl}/dashboard/integrations?slack=${code ? "connected" : "failed"}`);
});
