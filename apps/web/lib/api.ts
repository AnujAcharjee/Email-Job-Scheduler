export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export interface User {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
}

export interface SenderRecord {
  id: string;
  email: string;
  name: string | null;
  provider: "ETHEREAL" | "GMAIL" | "SMTP";
  smtpHost: string | null;
  smtpPort: number | null;
  smtpUser: string | null;
  smtpSecure: boolean | null;
  hourlyLimit: number;
  minDelayMs: number;
  isActive: boolean;
  createdAt: string;
}

export interface EmailRecord {
  id: string;
  userId: string;
  senderId?: string | null;
  senderEmail: string;
  recipient: string;
  subject: string;
  body: string;
  status: "PENDING" | "SCHEDULED" | "PROCESSING" | "SENT" | "FAILED" | "RATE_LIMITED";
  scheduledAt: string | null;
  sentAt: string | null;
  errorMessage?: string | null;
  metadata?: {
    messageId?: string;
    previewUrl?: string;
    [key: string]: any;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface EmailStats {
  TOTAL: number;
  SCHEDULED: number;
  PENDING: number;
  PROCESSING: number;
  SENT: number;
  FAILED: number;
  RATE_LIMITED: number;
}

export interface QueueMetrics {
  name: string;
  isPaused: boolean;
  counts: {
    waiting: number;
    active: number;
    delayed: number;
    completed: number;
    failed: number;
    total: number;
  };
  workerCount: number;
}

export interface SlackStatus {
  connected: boolean;
  oauthConfigured?: boolean;
  connection?: {
    id: string;
    channelName?: string | null;
    workspaceName?: string | null;
    rateLimitAlerts?: boolean;
    failureAlerts?: boolean;
    isActive?: boolean;
  } | null;
}

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  description?: string | null;
  attachments?: {
    filename: string;
    url: string;
    size: number;
    contentType?: string;
  }[] | null;
  createdAt: string;
  updatedAt?: string | null;
}

// Token helper
export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

export function setAuthToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem("token", token);
  } else {
    localStorage.removeItem("token");
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});

  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
    credentials: "include",
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `HTTP Error ${response.status}`);
  }

  return data as T;
}

export const api = {
  // Auth
  async loginWithGoogle(payload: string | { idToken?: string; accessToken?: string }) {
    const body = typeof payload === "string" ? { idToken: payload } : payload;
    const res = await request<{ success: boolean; token: string; user: User }>(
      "/auth/google",
      {
        method: "POST",
        body: JSON.stringify(body),
      }
    );
    if (res.token) setAuthToken(res.token);
    return res;
  },

  async getMe() {
    return request<{ success: boolean; user: User }>("/auth/me");
  },

  async logout() {
    try {
      await request("/auth/logout", { method: "POST" });
    } finally {
      setAuthToken(null);
    }
  },

  // Emails
  async getEmails(params: {
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
    hasAttachments?: boolean;
    sort?: "asc" | "desc";
  }) {
    const query = new URLSearchParams();
    if (params.status && params.status !== "ALL") query.set("status", params.status);
    if (params.search) query.set("search", params.search);
    if (params.page) query.set("page", params.page.toString());
    if (params.limit) query.set("limit", params.limit.toString());
    if (params.hasAttachments) query.set("hasAttachments", "true");
    if (params.sort) query.set("sort", params.sort);

    return request<{
      success: boolean;
      data: EmailRecord[];
      pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
      };
    }>(`/emails?${query.toString()}`);
  },

  async searchEmails(
    q: string,
    params?: {
      status?: string;
      hasAttachments?: boolean;
      sort?: "asc" | "desc";
    }
  ) {
    const query = new URLSearchParams({ q });
    if (params?.status && params.status !== "ALL") query.set("status", params.status);
    if (params?.hasAttachments) query.set("hasAttachments", "true");
    if (params?.sort) query.set("sort", params.sort);

    return request<{
      success: boolean;
      source?: string;
      query: string;
      data: EmailRecord[];
    }>(`/emails/search?${query.toString()}`);
  },

  async getEmailStats() {
    return request<{ success: boolean; stats: EmailStats }>("/emails/stats");
  },

  async getEmailById(id: string) {
    return request<{ success: boolean; email: EmailRecord }>(`/emails/${id}`);
  },

  async scheduleEmail(payload: {
    sender: string;
    recipient: string;
    subject: string;
    body: string;
    scheduledAt?: string;
    delayMs?: number;
    hourlyLimit?: number;
    metadata?: Record<string, any>;
  }) {
    return request<{ success: boolean; email: EmailRecord }>("/emails/schedule", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async bulkScheduleEmails(payload: {
    sender: string;
    recipients: string[];
    subject: string;
    body: string;
    scheduledAt?: string;
    interEmailDelayMs?: number;
    hourlyLimit?: number;
    metadata?: Record<string, any>;
  }) {
    return request<{
      success: boolean;
      message: string;
      count: number;
      emails: { id: string; recipient: string; jobId: string }[];
    }>("/emails/bulk-schedule", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  // Attachments
  async uploadAttachment(file: { filename: string; contentType: string; data: string }) {
    return request<{
      success: boolean;
      attachment: {
        filename: string;
        url: string;
        size: number;
        contentType: string;
        provider: string;
      };
    }>("/emails/upload-attachment", {
      method: "POST",
      body: JSON.stringify(file),
    });
  },

  // Queue
  async getQueueStatus() {
    return request<{ success: boolean; queue: QueueMetrics }>("/queue/status");
  },

  // Slack
  async getSlackStatus() {
    return request<SlackStatus & { success: boolean }>("/slack/status");
  },

  async getSlackOAuthUrl() {
    return request<{ success: boolean; url: string }>("/slack/oauth/url");
  },

  async connectSlack(webhookUrl: string, channelName?: string) {
    return request<{ success: boolean; message: string }>("/slack/connect", {
      method: "POST",
      body: JSON.stringify({ webhookUrl, channelName }),
    });
  },

  async disconnectSlack() {
    return request<{ success: boolean; message: string }>("/slack/disconnect", {
      method: "POST",
    });
  },

  async testSlackNotification() {
    return request<{ success: boolean; message: string }>("/slack/test", {
      method: "POST",
    });
  },

  // Templates
  async getTemplates() {
    return request<{ success: boolean; templates: EmailTemplate[] }>("/templates");
  },

  async createTemplate(payload: {
    name: string;
    subject: string;
    body: string;
    description?: string;
    attachments?: { filename: string; url: string; size: number; contentType?: string }[];
  }) {
    return request<{ success: boolean; template: EmailTemplate }>("/templates", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateTemplate(
    id: string,
    payload: {
      name?: string;
      subject?: string;
      body?: string;
      description?: string;
      attachments?: { filename: string; url: string; size: number; contentType?: string }[];
    }
  ) {
    return request<{ success: boolean; message: string; template: EmailTemplate }>(
      `/templates/${id}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    );
  },

  async deleteTemplate(id: string) {
    return request<{ success: boolean; message: string }>(`/templates/${id}`, {
      method: "DELETE",
    });
  },

  // Senders
  async getSenders() {
    return request<{ success: boolean; senders: SenderRecord[] }>("/senders");
  },

  async addSender(payload: {
    email: string;
    name?: string;
    provider?: "ETHEREAL" | "GMAIL" | "SMTP";
    smtpHost: string;
    smtpPort: number;
    smtpUser: string;
    smtpPass: string;
    smtpSecure: boolean;
    hourlyLimit: number;
  }) {
    return request<{ success: boolean; message: string; sender: SenderRecord }>(
      "/senders",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  async createEtherealSender(payload?: { name?: string; hourlyLimit?: number }) {
    return request<{ success: boolean; message: string; sender: SenderRecord }>(
      "/senders/ethereal",
      {
        method: "POST",
        body: JSON.stringify(payload || {}),
      }
    );
  },

  async deleteSender(id: string) {
    return request<{ success: boolean; message: string }>(`/senders/${id}`, {
      method: "DELETE",
    });
  },
};
