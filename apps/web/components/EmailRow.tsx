"use client";

import React, { useState } from "react";
import { Star, Paperclip } from "lucide-react";
import { Badge } from "@repo/ui";
import type { EmailRecord } from "../lib/api";

interface EmailRowProps {
  email: EmailRecord;
  onClick: () => void;
}

export function EmailRow({ email, onClick }: EmailRowProps) {
  const [starred, setStarred] = useState(false);

  // Format scheduled or sent timestamp
  const formatBadgeTime = (dateStr?: string | null) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
      hour12: true,
    });
  };

  const isScheduled = email.status === "SCHEDULED" || email.status === "PENDING";
  const isSent = email.status === "SENT";
  const isFailed = email.status === "FAILED";
  const isRateLimited = email.status === "RATE_LIMITED";

  return (
    <div
      onClick={onClick}
      className="group flex items-center justify-between px-6 py-3.5 border-b border-gray-100 dark:border-slate-800/80 hover:bg-gray-50/70 dark:hover:bg-slate-900/60 transition cursor-pointer text-xs"
    >
      <div className="flex items-center space-x-4 min-w-0 flex-1 mr-4">
        {/* Recipient */}
        <div className="w-36 shrink-0 truncate">
          <span className="font-semibold text-gray-900 dark:text-gray-100">To: </span>
          <span className="text-gray-700 dark:text-gray-300 font-medium">{email.recipient}</span>
        </div>

        {/* Status Badge from @repo/ui */}
        <div className="shrink-0">
          {isScheduled && (
            <Badge variant="scheduled" time={formatBadgeTime(email.scheduledAt)} />
          )}

          {isSent && <Badge variant="sent">Sent</Badge>}

          {isFailed && <Badge variant="failed">Failed</Badge>}

          {isRateLimited && (
            <Badge variant="rate_limited">
              Rate Limited{email.scheduledAt ? ` · ${formatBadgeTime(email.scheduledAt)}` : ""}
            </Badge>
          )}
        </div>

        {/* Subject & Preview Snippet */}
        <div className="truncate flex-1 flex items-center min-w-0">
          {Array.isArray(email.metadata?.attachments) && email.metadata.attachments.length > 0 && (
            <Paperclip className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mr-1.5" />
          )}
          <span className="font-semibold text-gray-900 dark:text-gray-100 mr-1.5 truncate">
            {email.subject || "(No Subject)"}
          </span>
          <span className="text-gray-400 dark:text-gray-500 font-normal truncate">
            — {(email.body || "").replace(/<[^>]*>?/gm, "").slice(0, 100)}
          </span>
        </div>
      </div>

      {/* Star Action */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          setStarred(!starred);
        }}
        className="shrink-0 text-gray-300 dark:text-gray-600 hover:text-amber-400 dark:hover:text-amber-400 transition p-1 cursor-pointer"
        aria-label="Star email"
      >
        <Star
          className={`w-4 h-4 ${
            starred ? "text-amber-400 fill-amber-400" : ""
          }`}
        />
      </button>
    </div>
  );
}
