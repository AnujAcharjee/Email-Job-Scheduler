"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  Star,
  Trash2,
  ExternalLink,
  Archive,
  CheckCircle,
  AlertCircle,
  Clock,
} from "lucide-react";
import type { EmailRecord } from "../lib/api";

interface EmailDetailModalProps {
  email: EmailRecord;
  onBack: () => void;
}

export function EmailDetailModal({ email, onBack }: EmailDetailModalProps) {
  const [starred, setStarred] = useState(false);

  const previewUrl = email.metadata?.previewUrl;
  const messageId = email.metadata?.messageId;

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

  const isHtml = /<\/?[a-z][\s\S]*>/i.test(email.body);

  return (
    <div className="flex-1 flex flex-col bg-white overflow-y-auto">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between px-8 py-4 border-b border-gray-100">
        <div className="flex items-center space-x-3 overflow-hidden mr-4">
          <button
            onClick={onBack}
            className="p-1.5 -ml-1.5 rounded-full hover:bg-gray-100 text-gray-600 transition shrink-0"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h2 className="text-base font-semibold text-gray-900 truncate">
            {email.subject}
          </h2>
        </div>

        <div className="flex items-center space-x-2 text-gray-400 shrink-0">
          <button
            onClick={() => setStarred(!starred)}
            className="p-1.5 rounded-full hover:bg-gray-100 hover:text-amber-400 transition"
          >
            <Star
              className={`w-4 h-4 ${
                starred ? "text-amber-400 fill-amber-400" : ""
              }`}
            />
          </button>
          <button className="p-1.5 rounded-full hover:bg-gray-100 hover:text-gray-600 transition">
            <Archive className="w-4 h-4" />
          </button>
          <button className="p-1.5 rounded-full hover:bg-gray-100 hover:text-rose-600 transition">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-4xl mx-auto w-full px-8 py-8 space-y-6">
        {/* Sender / Recipient Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-start space-x-3">
            <div className="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-sm shrink-0">
              {email.senderEmail[0]?.toUpperCase() || "S"}
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-semibold text-gray-900 text-sm">
                  {email.senderEmail.split("@")[0]}
                </span>
                <span className="text-xs text-gray-500">
                  &lt;{email.senderEmail}&gt;
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                to <span className="text-gray-700 font-medium">{email.recipient}</span>
              </p>
            </div>
          </div>

          <div className="text-right">
            <span className="text-xs text-gray-400">
              {formatDate(email.sentAt || email.scheduledAt || email.createdAt)}
            </span>
            <div className="mt-1">
              {email.status === "SENT" && (
                <span className="inline-flex items-center text-[11px] font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                  <CheckCircle className="w-3 h-3 mr-1" />
                  Delivered
                </span>
              )}
              {email.status === "SCHEDULED" && (
                <span className="inline-flex items-center text-[11px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                  <Clock className="w-3 h-3 mr-1" />
                  Scheduled
                </span>
              )}
              {email.status === "FAILED" && (
                <span className="inline-flex items-center text-[11px] font-medium text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full">
                  <AlertCircle className="w-3 h-3 mr-1" />
                  Failed
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Ethereal Mailbox Banner */}
        {previewUrl && (
          <div className="flex items-center justify-between p-3.5 bg-emerald-50/70 border border-emerald-200/80 rounded-xl">
            <div className="flex items-center space-x-2 text-xs text-emerald-900 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <span>Ethereal SMTP Dispatch Preview is available</span>
            </div>
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center space-x-1.5 px-3 py-1 bg-white border border-emerald-300 text-emerald-700 rounded-lg text-xs font-semibold hover:bg-emerald-50 transition shadow-xs"
            >
              <span>Open Mailbox Preview</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        {/* Failure banner if any */}
        {email.errorMessage && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
            <strong>Error Message:</strong> {email.errorMessage}
          </div>
        )}

        {/* Email Body */}
        <div className="text-gray-800 text-sm leading-relaxed border-t border-gray-100 pt-6">
          {isHtml ? (
            <div
              className="prose max-w-none text-sm text-gray-800"
              dangerouslySetInnerHTML={{ __html: email.body }}
            />
          ) : (
            <p className="whitespace-pre-wrap">{email.body}</p>
          )}
        </div>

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
