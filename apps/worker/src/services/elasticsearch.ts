import { Client } from "@elastic/elasticsearch";
import { config } from "../config.js";

export interface EmailElasticsearchDocument {
  emailId: string;
  userId: string;
  senderId?: string | null;
  senderEmail?: string;
  recipient: string;
  subject: string;
  bodySnippet: string;
  status: "SENT" | "FAILED" | "RATE_LIMITED";
  sentAt?: Date | string | null;
  failedReason?: string | null;
  previewUrl?: string | null;
  metadata?: Record<string, any> | null;
  indexedAt: string;
}

export class ElasticsearchService {
  private client: Client | null = null;
  private isConnected = false;
  private hasWarned = false;

  constructor() {
    try {
      this.client = new Client({
        node: config.elasticsearchNode,
        maxRetries: 2,
        requestTimeout: 3000,
        headers: {
          accept: "application/vnd.elasticsearch+json; compatible-with=8",
          "content-type": "application/vnd.elasticsearch+json; compatible-with=8",
        },
      });
    } catch (err: any) {
      console.warn(`[Elasticsearch] Initialization failed: ${err.message}`);
    }
  }

  /**
   * Initializes the emails index and mappings if Elasticsearch is available.
   */
  public async initIndex(): Promise<boolean> {
    if (!this.client) return false;

    try {
      const exists = await this.client.indices.exists({
        index: config.elasticsearchIndex,
      });

      if (!exists) {
        await this.client.indices.create({
          index: config.elasticsearchIndex,
          mappings: {
            properties: {
              emailId: { type: "keyword" },
              userId: { type: "keyword" },
              senderId: { type: "keyword" },
              senderEmail: { type: "keyword" },
              recipient: { type: "keyword", fields: { text: { type: "text" } } },
              subject: { type: "text" },
              bodySnippet: { type: "text" },
              status: { type: "keyword" },
              sentAt: { type: "date" },
              failedReason: { type: "text" },
              previewUrl: { type: "keyword" },
              metadata: { type: "object", dynamic: true },
              indexedAt: { type: "date" },
            },
          },
        });
        console.log(`[Elasticsearch] Index '${config.elasticsearchIndex}' created with mappings.`);
      }

      this.isConnected = true;
      return true;
    } catch (error: any) {
      if (!this.hasWarned) {
        console.warn(
          `[Elasticsearch] Service unavailable at ${config.elasticsearchNode}: indexing will be skipped gracefully.`
        );
        this.hasWarned = true;
      }
      this.isConnected = false;
      return false;
    }
  }

  /**
   * Indexes a sent or failed email record into Elasticsearch.
   */
  public async indexEmail(doc: EmailElasticsearchDocument): Promise<boolean> {
    if (!this.client) return false;

    try {
      await this.client.index({
        index: config.elasticsearchIndex,
        id: doc.emailId,
        refresh: true,
        document: {
          ...doc,
          indexedAt: doc.indexedAt || new Date().toISOString(),
        },
      });

      return true;
    } catch (error: any) {
      if (!this.hasWarned) {
        console.warn(
          `[Elasticsearch] Failed to index document for email ${doc.emailId}: ${error.message}`
        );
        this.hasWarned = true;
      }
      return false;
    }
  }

  /**
   * Graceful close of Elasticsearch connection.
   */
  public async close(): Promise<void> {
    if (this.client) {
      try {
        await this.client.close();
      } catch {
        // Ignore close errors
      }
    }
  }
}

export const elasticsearchService = new ElasticsearchService();
