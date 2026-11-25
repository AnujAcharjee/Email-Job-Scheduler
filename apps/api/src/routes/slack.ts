import { Router, type Request, type Response } from "express";
import jwt from "jsonwebtoken";
import { db, slackConnections, eq } from "@repo/db";
import { UpsertSlackConnectionSchema } from "@repo/types";
import { requireAuth } from "../middleware/auth.js";
import { config } from "../config.js";

export const slackRouter = Router();

interface SlackOAuthStatePayload {
  userId: string;
  purpose: "slack_oauth";
}

function getSlackRedirectUri(req: Request): string {
  if (config.slackRedirectUri) return config.slackRedirectUri;
  const proto = (req.headers["x-forwarded-proto"] as string) || req.protocol || "http";
  const host = (req.headers["x-forwarded-host"] as string) || req.get("host") || `localhost:${config.port}`;
  return `${proto}://${host}/slack/callback`;
}

async function upsertUserSlackConnection(params: {
  userId: string;
  webhookUrl: string;
  channelName?: string | null;
  workspaceName?: string | null;
  rateLimitAlerts?: boolean;
  failureAlerts?: boolean;
}) {
  const existing = await db
    .select()
    .from(slackConnections)
    .where(eq(slackConnections.userId, params.userId))
    .limit(1);

  if (existing[0]) {
    const [updated] = await db
      .update(slackConnections)
      .set({
        webhookUrl: params.webhookUrl,
        channelName: params.channelName ?? existing[0].channelName,
        workspaceName: params.workspaceName !== undefined ? params.workspaceName : existing[0].workspaceName,
        rateLimitAlerts: params.rateLimitAlerts ?? existing[0].rateLimitAlerts,
        failureAlerts: params.failureAlerts ?? existing[0].failureAlerts,
        isActive: true,
        updatedAt: new Date(),
      })
      .where(eq(slackConnections.id, existing[0].id))
      .returning();
    return updated;
  }

  const [inserted] = await db
    .insert(slackConnections)
    .values({
      userId: params.userId,
      webhookUrl: params.webhookUrl,
      channelName: params.channelName || null,
      workspaceName: params.workspaceName || null,
      rateLimitAlerts: params.rateLimitAlerts ?? true,
      failureAlerts: params.failureAlerts ?? true,
      isActive: true,
    })
    .returning();
  return inserted;
}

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
        workspaceName: slackConnections.workspaceName,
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
      oauthConfigured: Boolean(config.slackClientId && config.slackClientSecret),
      connection: connection || null,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || "Failed to check Slack status" });
  }
});

/**
 * GET /slack/oauth/url
 * Generates a Slack OAuth v2 authorization URL with incoming-webhook scope and signed state
 */
slackRouter.get("/oauth/url", requireAuth, async (req: Request, res: Response): Promise<void> => {
  if (!config.slackClientId || !config.slackClientSecret) {
    res.status(400).json({
      success: false,
      error: "Slack OAuth is not configured on the server. Set SLACK_CLIENT_ID and SLACK_CLIENT_SECRET.",
    });
    return;
  }

  const statePayload: SlackOAuthStatePayload = {
    userId: req.user!.id,
    purpose: "slack_oauth",
  };
  const state = jwt.sign(statePayload, config.jwtSecret, { expiresIn: "10m" });
  const redirectUri = getSlackRedirectUri(req);

  const params = new URLSearchParams({
    client_id: config.slackClientId,
    scope: "incoming-webhook",
    redirect_uri: redirectUri,
    state,
  });

  res.status(200).json({
    success: true,
    url: `https://slack.com/oauth/v2/authorize?${params.toString()}`,
  });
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
    const connection = await upsertUserSlackConnection({
      userId: req.user!.id,
      webhookUrl,
      channelName,
      rateLimitAlerts: rateLimitAlerts ?? undefined,
      failureAlerts: failureAlerts ?? undefined,
    });

    res.status(200).json({
      success: true,
      message: "Slack webhook connected successfully",
      connection: {
        id: connection?.id,
        channelName: connection?.channelName,
        workspaceName: connection?.workspaceName,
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
 * Handles OAuth callback when connecting Slack app, exchanges code for webhook,
 * saves webhook URL, channel, and workspace against the logged-in user, and redirects back.
 */
slackRouter.get("/callback", async (req: Request, res: Response): Promise<void> => {
  const dashboardUrl = `${config.clientUrl}/?tab=slack`;
  const { code, state, error } = req.query;

  if (error) {
    res.redirect(`${dashboardUrl}&slack=error&reason=${encodeURIComponent(String(error))}`);
    return;
  }

  if (!code || !state) {
    res.redirect(`${dashboardUrl}&slack=error&reason=missing_code_or_state`);
    return;
  }

  if (!config.slackClientId || !config.slackClientSecret) {
    res.redirect(`${dashboardUrl}&slack=error&reason=oauth_not_configured`);
    return;
  }

  let decodedState: SlackOAuthStatePayload;
  try {
    decodedState = jwt.verify(String(state), config.jwtSecret) as SlackOAuthStatePayload;
    if (decodedState.purpose !== "slack_oauth" || !decodedState.userId) {
      throw new Error("Invalid state payload");
    }
  } catch {
    res.redirect(`${dashboardUrl}&slack=error&reason=invalid_or_expired_state`);
    return;
  }

  try {
    const redirectUri = getSlackRedirectUri(req);
    const params = new URLSearchParams({
      client_id: config.slackClientId,
      client_secret: config.slackClientSecret,
      code: String(code),
      redirect_uri: redirectUri,
    });

    const tokenRes = await fetch("https://slack.com/api/oauth.v2.access", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });

    const data = (await tokenRes.json()) as {
      ok?: boolean;
      error?: string;
      team?: { id?: string; name?: string };
      incoming_webhook?: { url?: string; channel?: string; channel_id?: string };
    };

    if (!data.ok || !data.incoming_webhook?.url) {
      const reason = data.error || "oauth_exchange_failed";
      res.redirect(`${dashboardUrl}&slack=error&reason=${encodeURIComponent(reason)}`);
      return;
    }

    const rawChannel = data.incoming_webhook.channel || null;
    const channelName = rawChannel ? rawChannel.replace(/^#/, "") : null;
    const workspaceName = data.team?.name || null;

    await upsertUserSlackConnection({
      userId: decodedState.userId,
      webhookUrl: data.incoming_webhook.url,
      channelName,
      workspaceName,
    });

    res.redirect(`${dashboardUrl}&slack=connected`);
  } catch (err: any) {
    console.error("[Slack OAuth] Callback exchange error:", err?.message || err);
    res.redirect(`${dashboardUrl}&slack=error&reason=server_error`);
  }
});
