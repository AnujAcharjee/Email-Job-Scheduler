import { z } from "zod";
import { EmailStatusSchema, SenderProviderSchema } from "./common.js";

// --- User Schemas ---
export const UserRecordSchema = z.object({
  id: z.string().uuid(),
  googleId: z.string().min(1),
  email: z.string().trim().email(),
  name: z.string().nullish(),
  avatarUrl: z.string().url().nullish(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type UserRecord = z.infer<typeof UserRecordSchema>;

export const CreateUserSchema = z.object({
  googleId: z.string().min(1),
  email: z.string().trim().email(),
  name: z.string().nullish(),
  avatarUrl: z.string().url().nullish(),
});
export type CreateUser = z.infer<typeof CreateUserSchema>;

// --- Sender Schemas ---
export const SenderRecordSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  email: z.string().trim().email(),
  name: z.string().nullish(),
  provider: SenderProviderSchema,
  smtpHost: z.string().nullish(),
  smtpPort: z.number().int().nullish(),
  smtpUser: z.string().nullish(),
  smtpPass: z.string().nullish(),
  smtpSecure: z.boolean().default(false),
  hourlyLimit: z.number().int().positive().default(50),
  minDelayMs: z.number().int().nonnegative().default(2000),
  isActive: z.boolean().default(true),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type SenderRecord = z.infer<typeof SenderRecordSchema>;

export const CreateSenderSchema = z.object({
  email: z.string().trim().email("Invalid sender email address"),
  name: z.string().trim().nullish(),
  provider: SenderProviderSchema.default("ETHEREAL"),
  smtpHost: z.string().trim().nullish(),
  smtpPort: z.number().int().positive().default(587).nullish(),
  smtpUser: z.string().trim().nullish(),
  smtpPass: z.string().nullish(),
  smtpSecure: z.boolean().default(false).nullish(),
  hourlyLimit: z.number().int().positive().default(50).nullish(),
  minDelayMs: z.number().int().nonnegative().default(2000).nullish(),
});
export type CreateSender = z.infer<typeof CreateSenderSchema>;

// --- Email Template Schemas ---
export const EmailTemplateRecordSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  name: z.string().trim().min(1, "Template name is required"),
  subject: z.string().trim().min(1, "Subject is required"),
  body: z.string().min(1, "Body is required"),
  description: z.string().trim().nullish(),
  attachments: z.array(z.record(z.string(), z.unknown())).nullish(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type EmailTemplateRecord = z.infer<typeof EmailTemplateRecordSchema>;

export const CreateEmailTemplateSchema = z.object({
  name: z.string().trim().min(1, "Template name is required"),
  subject: z.string().trim().min(1, "Subject is required"),
  body: z.string().min(1, "Body is required"),
  description: z.string().trim().nullish(),
  attachments: z.array(z.record(z.string(), z.unknown())).nullish(),
});
export type CreateEmailTemplate = z.infer<typeof CreateEmailTemplateSchema>;

// --- Email Record Schema ---
export const EmailRecordSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  senderId: z.string().uuid().nullish(),
  templateId: z.string().uuid().nullish(),
  jobId: z.string().nullish(),
  senderEmail: z.string().trim().email(),
  recipient: z.string().trim().email(),
  subject: z.string().min(1),
  body: z.string().min(1),
  status: EmailStatusSchema,
  scheduledAt: z.date().nullish(),
  sentAt: z.date().nullish(),
  failedAt: z.date().nullish(),
  attempts: z.number().int().default(0),
  previewUrl: z.string().url().nullish(),
  errorMessage: z.string().nullish(),
  metadata: z.record(z.string(), z.unknown()).nullish(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type EmailRecord = z.infer<typeof EmailRecordSchema>;

// --- Slack Connection Schemas ---
export const SlackConnectionRecordSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  webhookUrl: z.string().trim().url("Invalid Slack webhook URL"),
  channelName: z.string().trim().nullish(),
  rateLimitAlerts: z.boolean().default(true),
  failureAlerts: z.boolean().default(true),
  isActive: z.boolean().default(true),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type SlackConnectionRecord = z.infer<typeof SlackConnectionRecordSchema>;

export const UpsertSlackConnectionSchema = z.object({
  webhookUrl: z.string().trim().url("Invalid Slack webhook URL"),
  channelName: z.string().trim().nullish(),
  rateLimitAlerts: z.boolean().default(true).nullish(),
  failureAlerts: z.boolean().default(true).nullish(),
});
export type UpsertSlackConnection = z.infer<typeof UpsertSlackConnectionSchema>;

// --- Email Log Record Schema ---
export const EmailLogRecordSchema = z.object({
  id: z.string().uuid(),
  emailId: z.string().uuid(),
  status: EmailStatusSchema,
  message: z.string().nullish(),
  details: z.record(z.string(), z.unknown()).nullish(),
  createdAt: z.date(),
});
export type EmailLogRecord = z.infer<typeof EmailLogRecordSchema>;
