import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  pgEnum,
  jsonb,
  integer,
  boolean,
  index,
} from "drizzle-orm/pg-core";

// --- Enums ---

export const emailStatusEnum = pgEnum("email_status", [
  "PENDING",
  "SCHEDULED",
  "PROCESSING",
  "SENT",
  "FAILED",
  "RATE_LIMITED",
]);

export const senderProviderEnum = pgEnum("sender_provider", [
  "ETHEREAL",
  "SMTP",
  "GMAIL",
]);

// --- 1. Users Table (Google account details and user ID) ---
export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    googleId: varchar("google_id", { length: 255 }).unique().notNull(),
    email: varchar("email", { length: 255 }).unique().notNull(),
    name: varchar("name", { length: 255 }),
    avatarUrl: text("avatar_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("users_email_idx").on(table.email),
    index("users_google_id_idx").on(table.googleId),
  ]
);

// --- 2. Senders Table (Connected email accounts and SMTP settings) ---
export const senders = pgTable(
  "senders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    name: varchar("name", { length: 255 }),
    provider: senderProviderEnum("provider").default("ETHEREAL").notNull(),
    // SMTP Credentials & Settings
    smtpHost: varchar("smtp_host", { length: 255 }),
    smtpPort: integer("smtp_port").default(587),
    smtpUser: varchar("smtp_user", { length: 255 }),
    smtpPass: text("smtp_pass"), // Encrypted / hashed secret
    smtpSecure: boolean("smtp_secure").default(false),
    // Sender limits & delay requirements
    hourlyLimit: integer("hourly_limit").default(50).notNull(),
    minDelayMs: integer("min_delay_ms").default(2000).notNull(), // inter-email delay
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("senders_user_id_idx").on(table.userId),
    index("senders_email_idx").on(table.email),
  ]
);

// --- 3. Email Templates Table ---
export const emailTemplates = pgTable(
  "email_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(), // Supports variables like {{name}}
    description: text("description"),
    attachments: jsonb("attachments"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("email_templates_user_id_idx").on(table.userId),
  ]
);

// --- 4. Emails Table (recipient, subject, body, sender, scheduled time, status, sent time) ---
export const emails = pgTable(
  "emails",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    senderId: uuid("sender_id").references(() => senders.id, { onDelete: "set null" }),
    templateId: uuid("template_id").references(() => emailTemplates.id, { onDelete: "set null" }),
    jobId: varchar("job_id", { length: 255 }).unique(), // BullMQ job ID for idempotency
    senderEmail: varchar("sender_email", { length: 255 }).notNull(),
    recipient: varchar("recipient", { length: 255 }).notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    status: emailStatusEnum("status").default("PENDING").notNull(),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    failedAt: timestamp("failed_at", { withTimezone: true }),
    attempts: integer("attempts").default(0).notNull(),
    previewUrl: text("preview_url"), // Ethereal email preview link
    errorMessage: text("error_message"),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("emails_user_id_idx").on(table.userId),
    index("emails_sender_email_idx").on(table.senderEmail),
    index("emails_recipient_idx").on(table.recipient),
    index("emails_status_idx").on(table.status),
    index("emails_scheduled_at_idx").on(table.scheduledAt),
  ]
);

// --- 5. Slack Connections Table (each user's Slack connection for rate limit alerts) ---
export const slackConnections = pgTable(
  "slack_connections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull()
      .unique(),
    webhookUrl: text("webhook_url").notNull(),
    channelName: varchar("channel_name", { length: 255 }),
    workspaceName: varchar("workspace_name", { length: 255 }),
    rateLimitAlerts: boolean("rate_limit_alerts").default(true).notNull(),
    failureAlerts: boolean("failure_alerts").default(true).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("slack_connections_user_id_idx").on(table.userId),
  ]
);

// --- 6. Email Dispatch Logs Table (Audit history) ---
export const emailLogs = pgTable(
  "email_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    emailId: uuid("email_id")
      .references(() => emails.id, { onDelete: "cascade" })
      .notNull(),
    status: emailStatusEnum("status").notNull(),
    message: text("message"),
    details: jsonb("details"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("email_logs_email_id_idx").on(table.emailId),
    index("email_logs_created_at_idx").on(table.createdAt),
  ]
);

// --- Inferred Types ---

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export type Sender = typeof senders.$inferSelect;
export type NewSender = typeof senders.$inferInsert;

export type EmailTemplate = typeof emailTemplates.$inferSelect;
export type NewEmailTemplate = typeof emailTemplates.$inferInsert;

export type Email = typeof emails.$inferSelect;
export type NewEmail = typeof emails.$inferInsert;

export type SlackConnection = typeof slackConnections.$inferSelect;
export type NewSlackConnection = typeof slackConnections.$inferInsert;

export type EmailLog = typeof emailLogs.$inferSelect;
export type NewEmailLog = typeof emailLogs.$inferInsert;
