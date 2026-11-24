"use client";

import React, { useState, useRef } from "react";
import {
  ArrowLeft,
  Paperclip,
  Clock,
  Upload,
  Calendar,
  X,
  Check,
  AlertCircle,
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  AlignLeft,
  Quote,
  Link2,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { Button } from "@repo/ui";

interface ComposeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function ComposeModal({ isOpen, onClose, onSuccess }: ComposeModalProps) {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form states
  const [sender, setSender] = useState(
    user?.email || "oliver.brown@domain.io"
  );
  const [recipient, setRecipient] = useState("");
  const [bulkRecipients, setBulkRecipients] = useState<string[]>([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [delaySeconds, setDelaySeconds] = useState("2");
  const [hourlyLimit, setHourlyLimit] = useState("50");

  // Send later popup state
  const [showSendLaterPopup, setShowSendLaterPopup] = useState(false);
  const [scheduledAt, setScheduledAt] = useState<string>("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  // Handle CSV/TXT lead upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) return;

      // Extract all email addresses using regex
      const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
      const matches = Array.from(new Set(text.match(emailRegex) || []));

      if (matches.length > 0) {
        setBulkRecipients(matches);
        setRecipient(`${matches.length} leads loaded from ${file.name}`);
      } else {
        setError("No valid email addresses found in the uploaded file.");
      }
    };
    reader.readAsText(file);
  };

  // Schedule preset helper
  const applyPreset = (hoursFromNow: number) => {
    const target = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000);
    // Format to YYYY-MM-DDTHH:mm
    const localIso = new Date(target.getTime() - target.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
    setScheduledAt(localIso);
  };

  const applyTomorrowAt = (hour: number) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(hour, 0, 0, 0);
    const localIso = new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
    setScheduledAt(localIso);
  };

  // Submit scheduling
  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);

    if (!subject.trim()) {
      setError("Please provide an email subject.");
      return;
    }

    if (!body.trim()) {
      setError("Please write an email body message.");
      return;
    }

    setLoading(true);

    try {
      const scheduledIso = scheduledAt ? new Date(scheduledAt).toISOString() : undefined;
      const delayMs = (parseInt(delaySeconds, 10) || 2) * 1000;

      if (bulkRecipients.length > 0) {
        // Bulk dispatch
        await api.bulkScheduleEmails({
          sender,
          recipients: bulkRecipients,
          subject,
          body,
          scheduledAt: scheduledIso,
          interEmailDelayMs: delayMs,
        });
      } else {
        // Single dispatch
        if (!recipient.trim() || !recipient.includes("@")) {
          setError("Please provide a valid recipient email address.");
          setLoading(false);
          return;
        }

        await api.scheduleEmail({
          sender,
          recipient: recipient.trim(),
          subject,
          body,
          scheduledAt: scheduledIso,
          delayMs: scheduledIso ? undefined : delayMs,
        });
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to schedule email.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh] border border-gray-100 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-8 py-5 border-b border-gray-100">
          <div className="flex items-center space-x-3">
            <button
              onClick={onClose}
              className="p-1.5 -ml-1.5 rounded-full hover:bg-gray-100 text-gray-600 transition"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h2 className="text-base font-semibold text-gray-900">
              Compose New Email
            </h2>
          </div>

          <div className="flex items-center space-x-3 relative">
            <button
              type="button"
              className="p-2 rounded-full hover:bg-gray-100 text-emerald-600 transition flex items-center"
              title="Attachments"
            >
              <Paperclip className="w-4 h-4" />
              <span className="text-[10px] font-bold ml-0.5">1</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSendLaterPopup(!showSendLaterPopup)}
              className="p-2 rounded-full hover:bg-gray-100 text-emerald-600 transition"
              title="Schedule time"
            >
              <Clock className="w-4 h-4" />
            </button>

            {/* Send Later trigger button */}
            <Button
              type="button"
              variant={scheduledAt ? "secondary" : "outline"}
              pill
              size="sm"
              onClick={() => setShowSendLaterPopup(!showSendLaterPopup)}
              className={
                scheduledAt
                  ? "bg-amber-50 border-amber-400 text-amber-800 font-semibold text-xs"
                  : "border-emerald-600 text-emerald-700 hover:bg-emerald-50 text-xs font-semibold"
              }
            >
              {scheduledAt
                ? `Send: ${new Date(scheduledAt).toLocaleDateString([], {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}`
                : "Send Later"}
            </Button>

            {/* Direct Send button */}
            <Button
              type="button"
              disabled={loading}
              loading={loading}
              pill
              size="sm"
              onClick={() => handleSubmit()}
              className="px-5 text-xs font-semibold"
            >
              Send
            </Button>

            {/* Send Later Floating Popup Card (Matches Screenshot 5) */}
            {showSendLaterPopup && (
              <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-xl shadow-xl border border-gray-100 p-4 z-50 text-xs">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-semibold text-gray-900">Send Later</h4>
                  <button
                    onClick={() => setShowSendLaterPopup(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="mb-3">
                  <label className="text-[11px] text-gray-500 block mb-1">
                    Pick date &amp; time
                  </label>
                  <div className="relative">
                    <input
                      type="datetime-local"
                      value={scheduledAt}
                      onChange={(e) => setScheduledAt(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Quick Presets */}
                <div className="space-y-1 mb-4 border-t border-gray-100 pt-2.5">
                  <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                    Quick Presets
                  </p>
                  <button
                    type="button"
                    onClick={() => applyTomorrowAt(9)}
                    className="w-full text-left px-2 py-1.5 hover:bg-gray-50 rounded text-gray-700 transition"
                  >
                    Tomorrow, 9:00 AM
                  </button>
                  <button
                    type="button"
                    onClick={() => applyTomorrowAt(10)}
                    className="w-full text-left px-2 py-1.5 hover:bg-gray-50 rounded text-gray-700 transition"
                  >
                    Tomorrow, 10:00 AM
                  </button>
                  <button
                    type="button"
                    onClick={() => applyTomorrowAt(11)}
                    className="w-full text-left px-2 py-1.5 hover:bg-gray-50 rounded text-gray-700 transition"
                  >
                    Tomorrow, 11:00 AM
                  </button>
                  <button
                    type="button"
                    onClick={() => applyTomorrowAt(15)}
                    className="w-full text-left px-2 py-1.5 hover:bg-gray-50 rounded text-gray-700 transition"
                  >
                    Tomorrow, 3:00 PM
                  </button>
                </div>

                <div className="flex items-center justify-end space-x-2 pt-2 border-t border-gray-100">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setScheduledAt("");
                      setShowSendLaterPopup(false);
                    }}
                    className="text-gray-500 hover:text-gray-700 text-xs px-3 py-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    pill
                    onClick={() => setShowSendLaterPopup(false)}
                    className="text-xs px-4 py-1 font-medium"
                  >
                    Done
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Form Body */}
        <div className="flex-1 overflow-y-auto px-8 py-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* From Field */}
          <div className="flex items-center text-xs">
            <span className="w-20 font-medium text-gray-500 shrink-0">From</span>
            <div className="inline-flex items-center px-3 py-1.5 rounded-full bg-gray-100 text-gray-800 font-medium">
              <span>{sender}</span>
            </div>
          </div>

          {/* To Field with CSV/List Upload */}
          <div className="flex items-center text-xs border-b border-gray-100 pb-3">
            <span className="w-20 font-medium text-gray-500 shrink-0">To</span>
            <input
              type="text"
              value={recipient}
              onChange={(e) => {
                setRecipient(e.target.value);
                setBulkRecipients([]);
              }}
              placeholder="recipient@example.com or upload leads"
              className="flex-1 text-gray-900 placeholder:text-gray-400 focus:outline-none"
            />
            {/* Upload List Action */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".csv,.txt"
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center space-x-1 text-emerald-600 hover:text-emerald-700 font-semibold text-xs ml-3 cursor-pointer shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload List</span>
            </button>
          </div>

          {/* Leads Detected Badge */}
          {bulkRecipients.length > 0 && (
            <div className="ml-20 flex items-center space-x-2 text-xs text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
              <Check className="w-4 h-4 text-emerald-600" />
              <span>
                <strong>{bulkRecipients.length}</strong> email addresses detected and ready for batch dispatch
              </span>
            </div>
          )}

          {/* Subject Field */}
          <div className="flex items-center text-xs border-b border-gray-100 pb-3">
            <span className="w-20 font-medium text-gray-500 shrink-0">Subject</span>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="flex-1 text-gray-900 placeholder:text-gray-400 focus:outline-none"
            />
          </div>

          {/* Throttling Limits Configuration (Delay & Hourly Limit) */}
          <div className="flex items-center space-x-6 text-xs text-gray-600 pt-1">
            <div className="flex items-center space-x-2">
              <span className="text-gray-500">Delay between 2 emails</span>
              <div className="flex items-center">
                <input
                  type="number"
                  min="0"
                  value={delaySeconds}
                  onChange={(e) => setDelaySeconds(e.target.value)}
                  className="w-14 px-2 py-1 text-center border border-gray-200 rounded-lg text-xs font-mono font-medium focus:outline-none focus:border-emerald-500"
                />
                <span className="ml-1 text-[11px] text-gray-400">sec</span>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <span className="text-gray-500">Hourly Limit</span>
              <div className="flex items-center">
                <input
                  type="number"
                  min="1"
                  value={hourlyLimit}
                  onChange={(e) => setHourlyLimit(e.target.value)}
                  className="w-14 px-2 py-1 text-center border border-gray-200 rounded-lg text-xs font-mono font-medium focus:outline-none focus:border-emerald-500"
                />
                <span className="ml-1 text-[11px] text-gray-400">/hr</span>
              </div>
            </div>
          </div>

          {/* Rich Body Editor Container */}
          <div className="rounded-2xl bg-gray-50/70 border border-gray-100 p-4 space-y-3 mt-4">
            {/* Formatting Toolbar */}
            <div className="flex items-center space-x-1.5 text-gray-400 border-b border-gray-200/60 pb-2.5 overflow-x-auto">
              <button
                type="button"
                className="p-1 rounded hover:bg-gray-200 hover:text-gray-700 transition"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                className="p-1 rounded hover:bg-gray-200 hover:text-gray-700 transition"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
              <span className="w-px h-3.5 bg-gray-200 mx-1" />
              <button
                type="button"
                className="p-1 rounded hover:bg-gray-200 hover:text-gray-700 font-bold text-xs transition"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                className="p-1 rounded hover:bg-gray-200 hover:text-gray-700 italic text-xs transition"
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                className="p-1 rounded hover:bg-gray-200 hover:text-gray-700 underline text-xs transition"
              >
                <Underline className="w-3.5 h-3.5" />
              </button>
              <span className="w-px h-3.5 bg-gray-200 mx-1" />
              <button
                type="button"
                className="p-1 rounded hover:bg-gray-200 hover:text-gray-700 transition"
              >
                <AlignLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                className="p-1 rounded hover:bg-gray-200 hover:text-gray-700 transition"
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                className="p-1 rounded hover:bg-gray-200 hover:text-gray-700 transition"
              >
                <ListOrdered className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                className="p-1 rounded hover:bg-gray-200 hover:text-gray-700 transition"
              >
                <Quote className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                className="p-1 rounded hover:bg-gray-200 hover:text-gray-700 transition"
              >
                <Link2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Editor Textarea */}
            <textarea
              rows={9}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Type Your Reply..."
              className="w-full bg-transparent text-xs text-gray-800 placeholder:text-gray-400 focus:outline-none resize-none leading-relaxed"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
