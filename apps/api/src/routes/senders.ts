import { Router, type Request, type Response } from "express";
import nodemailer from "nodemailer";
import { db, senders, eq, and } from "@repo/db";
import { z } from "@repo/types";
import { requireAuth } from "../middleware/auth.js";

export const sendersRouter = Router();

const CreateSenderSchema = z.object({
  email: z.string().email("Valid sender email is required"),
  name: z.string().min(1).max(255).optional(),
  provider: z.enum(["ETHEREAL", "GMAIL", "SMTP"]).default("SMTP"),
  smtpHost: z.string().min(1, "SMTP host is required"),
  smtpPort: z.coerce.number().int().min(1).max(65535).default(587),
  smtpUser: z.string().min(1, "SMTP username is required"),
  smtpPass: z.string().min(1, "SMTP password is required"),
  smtpSecure: z.boolean().default(false),
  hourlyLimit: z.coerce.number().int().min(1).max(10000).default(50),
  minDelayMs: z.coerce.number().int().min(0).max(60000).default(2000),
});

function sanitizeSender(s: typeof senders.$inferSelect) {
  return {
    id: s.id,
    email: s.email,
    name: s.name,
    provider: s.provider,
    smtpHost: s.smtpHost,
    smtpPort: s.smtpPort,
    smtpUser: s.smtpUser,
    smtpSecure: s.smtpSecure,
    hourlyLimit: s.hourlyLimit,
    minDelayMs: s.minDelayMs,
    isActive: s.isActive,
    createdAt: s.createdAt,
  };
}

/**
 * GET /senders
 * Lists all verified/active senders for the authenticated user.
 * Ensures the user's primary account email is always available as a default sender.
 */
sendersRouter.get("/", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    let userSenders = await db
      .select()
      .from(senders)
      .where(and(eq(senders.userId, userId), eq(senders.isActive, true)));

    // Ensure account creator's primary email is always present
    const hasPrimary = userSenders.some(
      (s) => s.email.toLowerCase() === req.user!.email.toLowerCase()
    );
    if (!hasPrimary) {
      const [created] = await db
        .insert(senders)
        .values({
          userId,
          email: req.user!.email,
          name: req.user!.name || req.user!.email.split("@")[0],
          provider: "ETHEREAL",
          hourlyLimit: 50,
          minDelayMs: 2000,
          isActive: true,
        })
        .returning();
      if (created) {
        userSenders = [created, ...userSenders];
      }
    }

    res.status(200).json({
      success: true,
      senders: userSenders.map(sanitizeSender),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message || "Failed to fetch senders",
    });
  }
});

/**
 * POST /senders
 * Verifies SMTP credentials via real handshake (transporter.verify()) and saves the sender.
 */
sendersRouter.post("/", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const validation = CreateSenderSchema.safeParse(req.body);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        error: validation.error.errors[0]?.message || "Invalid sender configuration",
      });
      return;
    }

    const data = validation.data;
    const userId = req.user!.id;

    // 1. Verify SMTP connection & credentials before saving
    const transporter = nodemailer.createTransport({
      host: data.smtpHost,
      port: data.smtpPort,
      secure: data.smtpSecure,
      auth: {
        user: data.smtpUser,
        pass: data.smtpPass,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
    });

    try {
      await transporter.verify();
    } catch (verifyErr: any) {
      res.status(400).json({
        success: false,
        error: `SMTP verification failed: ${verifyErr?.message || "Invalid credentials or unreachable host"}`,
      });
      return;
    }

    // 2. Check if sender email already exists for this user
    const existing = await db
      .select()
      .from(senders)
      .where(and(eq(senders.userId, userId), eq(senders.email, data.email)))
      .limit(1);

    let saved;
    if (existing[0]) {
      const [updated] = await db
        .update(senders)
        .set({
          name: data.name || existing[0].name,
          provider: data.provider,
          smtpHost: data.smtpHost,
          smtpPort: data.smtpPort,
          smtpUser: data.smtpUser,
          smtpPass: data.smtpPass,
          smtpSecure: data.smtpSecure,
          hourlyLimit: data.hourlyLimit,
          minDelayMs: data.minDelayMs,
          isActive: true,
          updatedAt: new Date(),
        })
        .where(eq(senders.id, existing[0].id))
        .returning();
      saved = updated;
    } else {
      const [inserted] = await db
        .insert(senders)
        .values({
          userId,
          email: data.email,
          name: data.name || data.email.split("@")[0],
          provider: data.provider,
          smtpHost: data.smtpHost,
          smtpPort: data.smtpPort,
          smtpUser: data.smtpUser,
          smtpPass: data.smtpPass,
          smtpSecure: data.smtpSecure,
          hourlyLimit: data.hourlyLimit,
          minDelayMs: data.minDelayMs,
          isActive: true,
        })
        .returning();
      saved = inserted;
    }

    res.status(201).json({
      success: true,
      message: "Sender SMTP credentials verified and saved",
      sender: saved ? sanitizeSender(saved) : null,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message || "Failed to add verified sender",
    });
  }
});

/**
 * POST /senders/ethereal
 * Provisions a new verified Ethereal test sender account in one click.
 */
sendersRouter.post("/ethereal", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const hourlyLimit = Number(req.body?.hourlyLimit) || 50;

    const testAccount = await nodemailer.createTestAccount();
    const transporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
    await transporter.verify();

    const [created] = await db
      .insert(senders)
      .values({
        userId,
        email: testAccount.user,
        name: req.body?.name || `Ethereal (${testAccount.user.split("@")[0]})`,
        provider: "ETHEREAL",
        smtpHost: testAccount.smtp.host,
        smtpPort: testAccount.smtp.port,
        smtpUser: testAccount.user,
        smtpPass: testAccount.pass,
        smtpSecure: testAccount.smtp.secure,
        hourlyLimit,
        minDelayMs: 2000,
        isActive: true,
      })
      .returning();

    res.status(201).json({
      success: true,
      message: "Verified Ethereal sender created",
      sender: created ? sanitizeSender(created) : null,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message || "Failed to provision Ethereal sender",
    });
  }
});

/**
 * DELETE /senders/:id
 * Removes a custom sender (prevents removing the user's primary account email).
 */
sendersRouter.delete("/:id", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const id = req.params.id as string;

    const [target] = await db
      .select()
      .from(senders)
      .where(and(eq(senders.id, id), eq(senders.userId, userId)))
      .limit(1);

    if (!target) {
      res.status(404).json({ success: false, error: "Sender not found" });
      return;
    }

    if (target.email.toLowerCase() === req.user!.email.toLowerCase()) {
      res.status(400).json({
        success: false,
        error: "Cannot remove your primary account sender",
      });
      return;
    }

    await db
      .update(senders)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(senders.id, id));

    res.status(200).json({ success: true, message: "Sender removed" });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message || "Failed to remove sender",
    });
  }
});
