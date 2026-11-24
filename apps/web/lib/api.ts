export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export interface User {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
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
  channel?: string | null;
  rateLimitAlerts?: boolean;
  failureAlerts?: boolean;
}

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  description?: string | null;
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
  async loginWithGoogle(idToken: string) {
    const res = await request<{ success: boolean; token: string; user: User }>(
      "/auth/google",
      {
        method: "POST",
        body: JSON.stringify({ idToken }),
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
  }) {
    const query = new URLSearchParams();
    if (params.status) query.set("status", params.status);
    if (params.search) query.set("search", params.search);
    if (params.page) query.set("page", params.page.toString());
    if (params.limit) query.set("limit", params.limit.toString());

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

  async searchEmails(q: string) {
    return request<{
      success: boolean;
      source?: string;
      query: string;
      data: EmailRecord[];
    }>(`/emails/search?q=${encodeURIComponent(q)}`);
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

  // Queue
  async getQueueStatus() {
    return request<{ success: boolean; queue: QueueMetrics }>("/queue/status");
  },

  // Slack
  async getSlackStatus() {
    return request<SlackStatus & { success: boolean }>("/slack/status");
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
};
