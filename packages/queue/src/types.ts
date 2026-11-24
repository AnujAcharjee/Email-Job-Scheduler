export interface EmailJobData {
  emailId: string;
  sender: string;
  recipient: string;
  subject: string;
  body: string;
  scheduledAt?: string;
  metadata?: Record<string, unknown>;
}

export interface EmailJobResult {
  success: boolean;
  messageId?: string;
  previewUrl?: string;
  sentAt: string;
  error?: string;
}
