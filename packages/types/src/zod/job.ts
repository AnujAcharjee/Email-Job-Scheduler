import { z } from "zod";

// BullMQ job payload
export const EmailJobPayloadSchema = z.object({
  emailId: z.string().uuid("Invalid emailId UUID"),
  sender: z.string().trim().email("Invalid sender email address"),
  recipient: z.string().trim().email("Invalid recipient email address"),
  subject: z.string().min(1),
  body: z.string().min(1),
  scheduledAt: z.string().nullish(),
  metadata: z.record(z.string(), z.unknown()).nullish(),
});
export type EmailJobPayload = z.infer<typeof EmailJobPayloadSchema>;

// BullMQ job result returned by worker
export const EmailJobResultSchema = z.object({
  success: z.boolean(),
  messageId: z.string().nullish(),
  previewUrl: z.string().url().nullish(),
  sentAt: z.string().datetime({ offset: true }),
  error: z.string().nullish(),
});
export type EmailJobResult = z.infer<typeof EmailJobResultSchema>;
