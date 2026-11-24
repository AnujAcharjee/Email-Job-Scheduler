import { z } from "zod";

export const EmailStatusSchema = z.enum([
  "PENDING",
  "SCHEDULED",
  "PROCESSING",
  "SENT",
  "FAILED",
  "RATE_LIMITED",
]);
export type EmailStatus = z.infer<typeof EmailStatusSchema>;

export const SenderProviderSchema = z.enum(["ETHEREAL", "SMTP", "GMAIL"]);
export type SenderProvider = z.infer<typeof SenderProviderSchema>;
