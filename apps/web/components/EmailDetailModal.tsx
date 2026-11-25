"use client";

import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import {
  ArrowLeft,
  Star,
  Trash2,
  ExternalLink,
  Archive,
  FileText,
  ChevronDown,
} from "lucide-react";
import { Badge } from "@repo/ui";
import type { EmailRecord } from "../lib/api";

interface EmailDetailModalProps {
  email: EmailRecord;
  onBack: () => void;
}

export function EmailDetailModal({ email, onBack }: EmailDetailModalProps) {
  const { user } = useAuth();
  const [starred, setStarred] = useState(false);

  const previewUrl = email.metadata?.previewUrl;
  const messageId = email.metadata?.messageId;
  const attachments: any[] = Array.isArray(email.metadata?.attachments)
    ? email.metadata.attachments
    : [];

  const formatBytes = (bytes?: number) => {
    if (!bytes || bytes === 0) return "1.2 MB";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return "Just now";
    return new Date(dateStr).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      hour12: true,
    });
  };

  const senderEmail = email.senderEmail || "sender@domain.io";
  const isHtml = /<\/?[a-z][\s\S]*>/i.test(email.body || "");

  return (
    <div className="flex-1 flex flex-col bg-white dark:bg-slate-950 text-gray-900 dark:text-gray-100 overflow-y-auto transition-colors">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between px-8 py-4 border-b border-gray-100 dark:border-slate-800">
        <div className="flex items-center space-x-3 overflow-hidden mr-4">
          <button
            onClick={onBack}
            className="p-1.5 -ml-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-600 dark:text-gray-300 transition shrink-0 cursor-pointer"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h2 className="text-base font-semibold text-gray-900 dark:text-white truncate">
            {email.subject || "(No Subject)"}
          </h2>
        </div>

        <div className="flex items-center space-x-2 text-gray-400 dark:text-gray-500 shrink-0">
          <button
            onClick={() => setStarred(!starred)}
            className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-amber-400 transition cursor-pointer"
            title="Star email"
          >
            <Star
              className={`w-4 h-4 ${
                starred ? "text-amber-400 fill-amber-400" : ""
              }`}
            />
          </button>
          <button className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-gray-600 dark:hover:text-gray-300 transition cursor-pointer" title="Archive">
            <Archive className="w-4 h-4" />
          </button>
          <button className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-rose-600 transition cursor-pointer" title="Delete">
            <Trash2 className="w-4 h-4" />
          </button>
          {user?.avatarUrl ? (
            <>
              <div className="w-px h-4 bg-gray-200 mx-1" />
              <div className="w-7 h-7 rounded-full overflow-hidden bg-gray-100 border border-gray-200/80 flex items-center justify-center shrink-0">
                <img
                  src={user.avatarUrl}
                  alt={user.name || "User"}
                  className="w-full h-full object-cover"
                />
              </div>
            </>
          ) : user?.name || user?.email ? (
            <>
              <div className="w-px h-4 bg-gray-200 mx-1" />
              <div className="w-7 h-7 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                {(user.name || user.email)[0]?.toUpperCase()}
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-4xl mx-auto w-full px-8 py-8 space-y-6">
        {/* Sender / Recipient Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-start space-x-3">
            {user?.avatarUrl && (senderEmail === user.email || senderEmail.toLowerCase() === user.email.toLowerCase()) ? (
              <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-100 border border-gray-200/80 flex items-center justify-center shrink-0">
                <img
                  src={user.avatarUrl}
                  alt={user.name || "Sender"}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-sm shrink-0">
                {senderEmail[0]?.toUpperCase() || "S"}
              </div>
            )}
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-semibold text-gray-900 dark:text-gray-100 text-sm">
                  {senderEmail.split("@")[0]}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  &lt;{senderEmail}&gt;
                </span>
              </div>
              <div className="flex items-center space-x-1 text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                <span>to</span>
                <span className="text-gray-700 dark:text-gray-300 font-medium">
                  {email.recipient === senderEmail ? "me" : email.recipient}
                </span>
                <ChevronDown className="w-3 h-3 text-gray-400" />
              </div>
            </div>
          </div>

          <div className="text-right">
            <span className="text-xs text-gray-400 dark:text-gray-500">
              {formatDate(email.sentAt || email.scheduledAt || email.createdAt)}
            </span>
            <div className="mt-1">
              {email.status === "SENT" && (
                <Badge variant="success">Delivered</Badge>
              )}
              {email.status === "SCHEDULED" && (
                <Badge variant="scheduled" time="Scheduled" />
              )}
              {email.status === "FAILED" && (
                <Badge variant="failed">Failed</Badge>
              )}
              {email.status === "RATE_LIMITED" && (
                <Badge variant="rate_limited">
                  Rate Limited
                  {email.scheduledAt
                    ? ` · Rescheduled for ${new Date(email.scheduledAt).toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                        second: "2-digit",
                        hour12: true,
                      })}`
                    : ""}
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* Ethereal Mailbox Banner */}
        {previewUrl && (
          <div className="flex items-center justify-between p-3.5 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800 rounded-xl">
            <div className="flex items-center space-x-2 text-xs text-emerald-900 dark:text-emerald-200 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <span>Ethereal SMTP Dispatch Preview is available</span>
            </div>
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center space-x-1.5 px-3 py-1 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 rounded-lg text-xs font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-950 transition shadow-xs cursor-pointer"
            >
              <span>Open Mailbox Preview</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        {/* Failure banner if any */}
        {email.errorMessage && (
          <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-800 dark:text-rose-200">
            <strong>Error Message:</strong> {email.errorMessage}
          </div>
        )}

        {/* Email Body */}
        <div className="text-gray-800 dark:text-gray-200 text-sm leading-relaxed border-t border-gray-100 dark:border-slate-800 pt-6">
          {isHtml ? (
            <div
              className="prose dark:prose-invert max-w-none text-sm text-gray-800 dark:text-gray-200 rich-text-content"
              dangerouslySetInnerHTML={{ __html: email.body }}
            />
          ) : (
            <p className="whitespace-pre-wrap">{email.body}</p>
          )}
        </div>

        {/* Real Uploaded Attachments Cards - Matches uploaded Figma Screenshot */}
        {attachments.length > 0 && (
          <div className="pt-6 border-t border-gray-100 dark:border-slate-800">
            <div className="flex flex-wrap gap-4">
              {attachments.map((att: any, idx: number) => {
                const filename = att.filename || att.name || `attachment-${idx + 1}.png`;
                const isImage =
                  att.contentType?.startsWith("image/") ||
                  /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(filename);
                const fileUrl = att.url || att.path || "#";

                return (
                  <a
                    key={`${fileUrl}-${idx}`}
                    href={fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-48 rounded-2xl overflow-hidden border border-gray-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs hover:shadow-md hover:border-gray-300 dark:hover:border-slate-700 transition block group cursor-pointer"
                    title={`Download / View ${filename}`}
                  >
                    {/* Top Preview Section */}
                    <div className="w-full h-28 bg-gray-100 dark:bg-slate-800 overflow-hidden relative">
                      {isImage ? (
                        <img
                          src={fileUrl}
                          alt={filename}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-200"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
                          <FileText className="w-8 h-8 mb-1 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-[10px] font-semibold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
                            {(filename.split(".").pop() || "FILE").slice(0, 4)}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Bottom Details Section (Matches screenshot: Filename in bold, size below) */}
                    <div className="p-3 bg-white dark:bg-slate-900">
                      <p className="text-xs font-semibold text-gray-900 dark:text-gray-100 truncate group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition">
                        {filename}
                      </p>
                      <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-0.5 font-medium">
                        {formatBytes(att.size)}
                      </p>
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        )}

        {/* Message ID / Audit Metadata Footer */}
        {messageId && (
          <div className="pt-6 border-t border-gray-100 text-[11px] text-gray-400 font-mono">
            <span>Message-ID: {messageId}</span>
          </div>
        )}
      </div>
    </div>
  );
}