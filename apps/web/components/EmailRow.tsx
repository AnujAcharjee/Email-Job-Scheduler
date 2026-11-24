"use client";

import React, { useState } from "react";
import { Star, Clock } from "lucide-react";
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
      className="group flex items-center justify-between px-6 py-3.5 border-b border-gray-100 hover:bg-gray-50/70 transition cursor-pointer text-xs"
    >
      <div className="flex items-center space-x-4 min-w-0 flex-1 mr-4">
        {/* Recipient */}
        <div className="w-36 shrink-0 truncate">
          <span className="font-semibold text-gray-900">To: </span>
          <span className="text-gray-700 font-medium">{email.recipient}</span>
        </div>

        {/* Status Badge */}
        <div className="shrink-0">
          {isScheduled && (
            <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200/70">
              <Clock className="w-3 h-3 text-amber-600 mr-0.5" />
              <span>{formatBadgeTime(email.scheduledAt)}</span>
            </span>
          )}

          {isSent && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-gray-100 text-gray-700">
              Sent
            </span>
          )}

          {isFailed && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200">
              Failed
            </span>
          )}

          {isRateLimited && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-orange-50 text-orange-700 border border-orange-200">
              Rate Limited
            </span>
          )}
        </div>

        {/* Subject & Preview Snippet */}
        <div className="truncate flex-1">
          <span className="font-semibold text-gray-900 mr-1.5">
            {email.subject}
          </span>
          <span className="text-gray-400 font-normal">
            — {email.body.replace(/<[^>]*>?/gm, "").slice(0, 100)}
          </span>
        </div>
      </div>

      {/* Star Action */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          setStarred(!starred);
        }}
        className="shrink-0 text-gray-300 hover:text-amber-400 transition p-1"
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
