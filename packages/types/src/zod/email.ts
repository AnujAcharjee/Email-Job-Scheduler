import { z } from "zod";
import { EmailStatusSchema } from "./common.js";

// Single email schedule request validation
export const ScheduleEmailRequestSchema = z.object({
  sender: z.string().trim().email("Invalid sender email address"),
  recipient: z.string().trim().email("Invalid recipient email address"),
  subject: z.string().trim().min(1, "Subject cannot be empty").max(500),
  body: z.string().min(1, "Email body cannot be empty"),
  scheduledAt: z
    .string()
    .datetime({ offset: true, message: "scheduledAt must be an ISO 8601 date-time string" })
    .nullish(),
  delayMs: z.number().int().nonnegative().nullish(),
  metadata: z.record(z.string(), z.unknown()).nullish(),
});
export type ScheduleEmailRequest = z.infer<typeof ScheduleEmailRequestSchema>;

// Bulk schedule email request (e.g. CSV batch upload)
export const BulkScheduleEmailRequestSchema = z.object({
  emails: z
    .array(ScheduleEmailRequestSchema)
    .min(1, "At least one email is required")
    .max(5000, "Batch limit is 5000 emails per request"),
});
export type BulkScheduleEmailRequest = z.infer<typeof BulkScheduleEmailRequestSchema>;

// Query parameters validation for dashboard/search
export const EmailQueryFilterSchema = z.object({
  sender: z.string().trim().email().nullish(),
  recipient: z.string().trim().email().nullish(),
  status: EmailStatusSchema.nullish(),
  search: z.string().trim().nullish(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  hasAttachments: z.coerce.boolean().nullish(),
  sort: z.enum(["asc", "desc"]).nullish(),
});
export type EmailQueryFilter = z.infer<typeof EmailQueryFilterSchema>;
