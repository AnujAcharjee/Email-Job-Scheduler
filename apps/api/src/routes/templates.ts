import { Router, type Request, type Response } from "express";
import { db, emailTemplates, eq, and, desc } from "@repo/db";
import { CreateEmailTemplateSchema } from "@repo/types";
import { requireAuth } from "../middleware/auth.js";

export const templatesRouter = Router();

/**
 * GET /templates
 * Lists all email templates created by current user
 */
templatesRouter.get("/", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const list = await db
      .select()
      .from(emailTemplates)
      .where(eq(emailTemplates.userId, userId))
      .orderBy(desc(emailTemplates.createdAt));

    res.status(200).json({
      success: true,
      count: list.length,
      templates: list,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || "Failed to fetch templates" });
  }
});

/**
 * POST /templates
 * Creates a new email template
 */
templatesRouter.post("/", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const validation = CreateEmailTemplateSchema.safeParse(req.body);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        error: validation.error.errors[0]?.message || "Invalid template payload",
      });
      return;
    }

    const { name, subject, body, description, attachments } = validation.data;
    const userId = req.user!.id;

    const [template] = await db
      .insert(emailTemplates)
      .values({
        userId,
        name,
        subject,
        body,
        description: description || null,
        attachments: attachments || null,
      })
      .returning();

    res.status(201).json({
      success: true,
      message: "Template created successfully",
      template,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || "Failed to create template" });
  }
});

/**
 * GET /templates/:id
 * Retrieves a template by ID
 */
templatesRouter.get("/:id", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    const list = await db
      .select()
      .from(emailTemplates)
      .where(and(eq(emailTemplates.id, id as string), eq(emailTemplates.userId, userId as string)))
      .limit(1);

    const template = list[0];
    if (!template) {
      res.status(404).json({ success: false, error: "Template not found" });
      return;
    }

    res.status(200).json({ success: true, template });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || "Failed to fetch template" });
  }
});

/**
 * PUT /templates/:id
 * Updates an existing template
 */
templatesRouter.put("/:id", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const validation = CreateEmailTemplateSchema.partial().safeParse(req.body);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        error: validation.error.errors[0]?.message || "Invalid template payload",
      });
      return;
    }

    const userId = req.user!.id;
    const { id } = req.params;
    const updates = validation.data;

    const [updated] = await db
      .update(emailTemplates)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(and(eq(emailTemplates.id, id as string), eq(emailTemplates.userId, userId as string)))
      .returning();

    if (!updated) {
      res.status(404).json({ success: false, error: "Template not found" });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Template updated successfully",
      template: updated,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || "Failed to update template" });
  }
});

/**
 * DELETE /templates/:id
 * Deletes a template
 */
templatesRouter.delete("/:id", requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    const [deleted] = await db
      .delete(emailTemplates)
      .where(and(eq(emailTemplates.id, id as string), eq(emailTemplates.userId, userId as string)))
      .returning();

    if (!deleted) {
      res.status(404).json({ success: false, error: "Template not found" });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Template deleted successfully",
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || "Failed to delete template" });
  }
});
