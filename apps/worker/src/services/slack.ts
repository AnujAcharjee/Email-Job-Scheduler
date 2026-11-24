import { db, slackConnections, eq, and } from "@repo/db";
import { createRedisClient } from "@repo/redis";

const redis = createRedisClient();

export interface RateLimitAlertParams {
  userId: string;
  senderEmail: string;
  hourlyLimit: number;
  currentCount: number;
  rescheduledDelayMs: number;
}

export interface EmailFailureAlertParams {
  userId: string;
  emailId: string;
  recipient: string;
  subject: string;
  errorMessage: string;
}

export class SlackAlertService {
  /**
   * Sends a Slack alert when a sender exceeds their hourly rate limit.
   */
  public static async sendRateLimitAlert(
    params: RateLimitAlertParams
  ): Promise<boolean> {
    try {
      const connections = await db
        .select()
        .from(slackConnections)
        .where(
          and(
            eq(slackConnections.userId, params.userId),
            eq(slackConnections.isActive, true),
            eq(slackConnections.rateLimitAlerts, true)
          )
        )
        .limit(1);

      const connection = connections[0];
      if (!connection || !connection.webhookUrl) {
        return false;
      }

      // Deduplicate: send at most one Slack alert per sender per hourly window
      const now = new Date();
      const hourBucket = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-${String(now.getUTCDate()).padStart(2, "0")}T${String(now.getUTCHours()).padStart(2, "0")}`;
      const dedupKey = `slack:ratelimit_alert:${params.userId}:${params.senderEmail}:${hourBucket}`;
      const ttlSeconds = Math.max(60, Math.ceil(params.rescheduledDelayMs / 1000));
      const acquired = await redis.set(dedupKey, "1", "EX", ttlSeconds, "NX");
      if (!acquired) {
        console.log(
          `[SlackAlert] Skipping duplicate rate-limit alert for ${params.senderEmail} in window ${hourBucket}`
        );
        return false;
      }

      const retryInMinutes = Math.ceil(params.rescheduledDelayMs / 60000);

      const payload = {
        text: `⚠️ *Hourly Rate Limit Reached* for \`${params.senderEmail}\``,
        blocks: [
          {
            type: "header",
            text: {
              type: "plain_text",
              text: "⚠️ Sender Rate Limit Exceeded",
              emoji: true,
            },
          },
          {
            type: "section",
            fields: [
              {
                type: "mrkdwn",
                text: `*Sender:*\n${params.senderEmail}`,
              },
              {
                type: "mrkdwn",
                text: `*Hourly Limit:*\n${params.hourlyLimit} emails/hour`,
              },
              {
                type: "mrkdwn",
                text: `*Sent in Current Window:*\n${params.currentCount}`,
              },
              {
                type: "mrkdwn",
                text: `*Next Reschedule:*\nIn ~${retryInMinutes} minutes`,
              },
            ],
          },
          {
            type: "context",
            elements: [
              {
                type: "mrkdwn",
                text: "ℹ️ Job has been automatically rescheduled in BullMQ without dropping.",
              },
            ],
          },
        ],
      };

      const response = await fetch(connection.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        console.warn(
          `[SlackAlert] Webhook returned status ${response.status}: ${response.statusText}`
        );
        return false;
      }

      console.log(`[SlackAlert] Rate limit notification dispatched for sender ${params.senderEmail}`);
      return true;
    } catch (error: any) {
      console.error("[SlackAlert] Failed to deliver Slack rate limit alert:", error.message);
      return false;
    }
  }

  /**
   * Sends a Slack alert when an email dispatch permanently fails.
   */
  public static async sendFailureAlert(
    params: EmailFailureAlertParams
  ): Promise<boolean> {
    try {
      const connections = await db
        .select()
        .from(slackConnections)
        .where(
          and(
            eq(slackConnections.userId, params.userId),
            eq(slackConnections.isActive, true),
            eq(slackConnections.failureAlerts, true)
          )
        )
        .limit(1);

      const connection = connections[0];
      if (!connection || !connection.webhookUrl) {
        return false;
      }

      const payload = {
        text: `❌ *Email Dispatch Failed* for recipient \`${params.recipient}\``,
        blocks: [
          {
            type: "header",
            text: {
              type: "plain_text",
              text: "❌ Email Dispatch Failed",
              emoji: true,
            },
          },
          {
            type: "section",
            fields: [
              {
                type: "mrkdwn",
                text: `*Recipient:*\n${params.recipient}`,
              },
              {
                type: "mrkdwn",
                text: `*Subject:*\n${params.subject}`,
              },
              {
                type: "mrkdwn",
                text: `*Email ID:*\n${params.emailId}`,
              },
              {
                type: "mrkdwn",
                text: `*Error:*\n\`${params.errorMessage.slice(0, 150)}\``,
              },
            ],
          },
        ],
      };

      const response = await fetch(connection.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      return response.ok;
    } catch (error: any) {
      console.error("[SlackAlert] Failed to deliver Slack failure alert:", error.message);
      return false;
    }
  }
}
