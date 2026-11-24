"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  ArrowLeft,
  Paperclip,
  Clock,
  Upload,
  Calendar,
  X,
  Check,
  AlertCircle,
  FileText,
  ChevronDown,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import { api, type EmailTemplate } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { Button } from "@repo/ui";
import { RichTextEditor } from "./RichTextEditor";

interface UploadedAttachment {
  filename: string;
  url: string;
  size: number;
  contentType?: string;
}

interface ComposeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialTemplate?: {
    name?: string;
    subject: string;
    body: string;
    attachments?: UploadedAttachment[];
  } | null;
}

export function ComposeModal({
  isOpen,
  onClose,
  onSuccess,
  initialTemplate,
}: ComposeModalProps) {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const recipientInputRef = useRef<HTMLInputElement>(null);

  // Form states
  const [sender, setSender] = useState(
    user?.email || "oliver.brown@domain.io"
  );

  // Multiple Recipient Email Pills State
  const [recipients, setRecipients] = useState<string[]>([]);
  const [recipientInput, setRecipientInput] = useState("");

  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [delaySeconds, setDelaySeconds] = useState("0");
  const [hourlyLimit, setHourlyLimit] = useState("0");

  // Real attachments state (Uploaded to Cloudinary)
  const [attachments, setAttachments] = useState<UploadedAttachment[]>([]);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);

  // Active template state
  const [activeTemplate, setActiveTemplate] = useState<{ name: string; subject: string; body: string } | null>(null);

  // Send later popup state
  const [showSendLaterPopup, setShowSendLaterPopup] = useState(false);
  const [scheduledAt, setScheduledAt] = useState<string>("");

  // Templates picker state
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [showTemplatesDropdown, setShowTemplatesDropdown] = useState(false);
  const [templateNotification, setTemplateNotification] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset all compose fields helper
  const resetCompose = () => {
    setRecipients([]);
    setRecipientInput("");
    setSubject("");
    setBody("");
    setAttachments([]);
    setScheduledAt("");
    setActiveTemplate(null);
    setDelaySeconds("0");
    setHourlyLimit("0");
    setError(null);
  };

  // Load templates and apply initial template if provided
  useEffect(() => {
    if (isOpen) {
      api.getTemplates()
        .then((res) => {
          if (res.success) {
            setTemplates(res.templates);
          }
        })
        .catch(() => {});
    }
  }, [isOpen]);

  useEffect(() => {
    if (initialTemplate) {
      setActiveTemplate({
        name: initialTemplate.name || "Custom Template",
        subject: initialTemplate.subject,
        body: initialTemplate.body,
      });
      setSubject(initialTemplate.subject);
      setBody(initialTemplate.body);
      if (initialTemplate.attachments && initialTemplate.attachments.length > 0) {
        setAttachments(initialTemplate.attachments);
      }
      setTemplateNotification(`Template "${initialTemplate.name || "Custom Template"}" loaded`);
    } else {
      setActiveTemplate(null);
    }
  }, [initialTemplate]);

  if (!isOpen) return null;

  // Email validation helper
  const isValidEmail = (email: string) => {
    return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email.trim());
  };

  // Add one or more emails to recipients pills
  const addRecipients = (rawText: string) => {
    const rawTokens = rawText.split(/[\s,;]+/);
    const validEmails: string[] = [];
    let invalidFound = false;

    for (const token of rawTokens) {
      const trimmed = token.trim();
      if (!trimmed) continue;
      if (isValidEmail(trimmed)) {
        if (!recipients.includes(trimmed) && !validEmails.includes(trimmed)) {
          validEmails.push(trimmed);
        }
      } else {
        invalidFound = true;
      }
    }

    if (validEmails.length > 0) {
      setRecipients((prev) => [...prev, ...validEmails]);
      setError(null);
    } else if (invalidFound && rawText.trim().length > 0) {
      setError("Please enter a valid email address (e.g. name@example.com).");
    }

    return validEmails.length > 0;
  };

  const removeRecipient = (indexToRemove: number) => {
    setRecipients((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  // Handle keyboard events on the "To" input (Enter, Comma, Backspace)
  const handleRecipientKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === "," || e.key === "Tab") {
      e.preventDefault();
      if (recipientInput.trim()) {
        const added = addRecipients(recipientInput);
        if (added) {
          setRecipientInput("");
        }
      }
    } else if (e.key === "Backspace" && recipientInput === "") {
      if (recipients.length > 0) {
        setRecipients((prev) => prev.slice(0, -1));
      }
    }
  };

  // Handle pasting text containing emails
  const handleRecipientPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text");
    if (pasted && (pasted.includes(",") || pasted.includes("@") || pasted.includes("\n"))) {
      e.preventDefault();
      addRecipients(pasted);
      setRecipientInput("");
    }
  };

  // Handle CSV/TXT lead upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) return;

      const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
      const matches = Array.from(new Set(text.match(emailRegex) || []));

      if (matches.length > 0) {
        setRecipients((prev) => {
          const combined = new Set([...prev, ...matches]);
          return Array.from(combined);
        });
        setError(null);
      } else {
        setError("No valid email addresses found in the uploaded file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  // Handle Cloudinary Attachment Upload
  const handleAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploadingAttachment(true);
    setError(null);

    try {
      for (const file of files) {
        const base64Data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(new Error(`Failed to read file ${file.name}`));
          reader.readAsDataURL(file);
        });

        const res = await api.uploadAttachment({
          filename: file.name,
          contentType: file.type || "application/octet-stream",
          data: base64Data,
        });

        if (res.success && res.attachment) {
          setAttachments((prev) => [
            ...prev,
            {
              filename: res.attachment.filename,
              url: res.attachment.url,
              size: res.attachment.size,
              contentType: res.attachment.contentType,
            },
          ]);
        }
      }
    } catch (err: any) {
      setError(err.message || "Failed to upload attachment.");
    } finally {
      setUploadingAttachment(false);
      if (e.target) e.target.value = "";
    }
  };

  const removeAttachment = (indexToRemove: number) => {
    setAttachments((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  // Apply selected template
  const applyTemplate = (tpl: EmailTemplate) => {
    setActiveTemplate({
      name: tpl.name,
      subject: tpl.subject,
      body: tpl.body,
    });
    setSubject(tpl.subject);
    setBody(tpl.body);
    if (tpl.attachments && tpl.attachments.length > 0) {
      setAttachments(tpl.attachments);
    }
    setShowTemplatesDropdown(false);
    setTemplateNotification(`Template "${tpl.name}" applied`);
    setTimeout(() => setTemplateNotification(null), 3000);
  };

  // Remove set template from compose and clear its data
  const clearAppliedTemplate = () => {
    const prevName = activeTemplate?.name || "Template";
    setActiveTemplate(null);
    setSubject("");
    setBody("");
    setAttachments([]);
    setShowTemplatesDropdown(false);
    setTemplateNotification(`Removed "${prevName}" and cleared fields`);
    setTimeout(() => setTemplateNotification(null), 3000);
  };

  // Schedule preset helpers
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
  const handleSubmit = async (overrideScheduledAt?: string) => {
    setError(null);

    // Commit any dangling input
    let finalRecipients = [...recipients];
    if (recipientInput.trim() && isValidEmail(recipientInput.trim())) {
      if (!finalRecipients.includes(recipientInput.trim())) {
        finalRecipients.push(recipientInput.trim());
      }
    }

    if (finalRecipients.length === 0) {
      setError("Please add at least one recipient email address.");
      recipientInputRef.current?.focus();
      return;
    }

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
      const activeScheduleTime = overrideScheduledAt !== undefined ? overrideScheduledAt : scheduledAt;
      const scheduledIso = activeScheduleTime ? new Date(activeScheduleTime).toISOString() : undefined;
      const delayMs = (parseInt(delaySeconds, 10) || 0) * 1000;
      const metadata = attachments.length > 0 ? { attachments } : undefined;

      if (finalRecipients.length > 1) {
        // Bulk dispatch
        await api.bulkScheduleEmails({
          sender,
          recipients: finalRecipients,
          subject,
          body,
          scheduledAt: scheduledIso,
          interEmailDelayMs: delayMs,
          metadata,
        });
      } else {
        // Single dispatch
        await api.scheduleEmail({
          sender,
          recipient: finalRecipients[0]!,
          subject,
          body,
          scheduledAt: scheduledIso,
          delayMs: scheduledIso ? undefined : delayMs,
          metadata,
        });
      }

      // Success: trigger dashboard refresh & reset compose form completely
      onSuccess();
      resetCompose();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to schedule email.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-slate-900 text-gray-900 dark:text-gray-100 rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh] border border-gray-100 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-150 transition-colors">
        {/* Header */}
        <div className="flex items-center justify-between px-8 py-5 border-b border-gray-100 dark:border-slate-800">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => {
                resetCompose();
                onClose();
              }}
              className="p-1.5 -ml-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-600 dark:text-gray-300 transition cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">
              Compose New Email
            </h2>
          </div>

          <div className="flex items-center space-x-2.5 relative">
            {/* Template Selector Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowTemplatesDropdown(!showTemplatesDropdown)}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full border border-gray-200 hover:border-emerald-500 text-gray-700 text-xs font-medium hover:bg-emerald-50/50 transition cursor-pointer"
                title="Select a saved template"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-600" />
                <span>Templates</span>
                {templates.length > 0 && (
                  <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-1.5 py-0.2 rounded-full">
                    {templates.length}
                  </span>
                )}
                <ChevronDown className="w-3 h-3 text-gray-400" />
              </button>

              {/* Templates Dropdown Menu */}
              {showTemplatesDropdown && (
                <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-xl shadow-xl border border-gray-100 p-2 z-50 text-xs">
                  <div className="flex items-center justify-between px-2 py-1.5 border-b border-gray-100 mb-1.5">
                    <span className="font-semibold text-gray-900">Email Templates</span>
                    <button
                      onClick={() => setShowTemplatesDropdown(false)}
                      className="text-gray-400 hover:text-gray-600 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Option to remove applied template and clear data */}
                  {activeTemplate && (
                    <button
                      type="button"
                      onClick={clearAppliedTemplate}
                      className="w-full flex items-center justify-between p-2 mb-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs transition cursor-pointer border border-rose-200/80"
                      title="Clear template subject and body from composer"
                    >
                      <div className="flex items-center space-x-1.5 truncate mr-1">
                        <RotateCcw className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        <span className="font-semibold">Remove Template</span>
                      </div>
                      <span className="text-[10px] text-rose-500 truncate max-w-[90px]">
                        Clear data
                      </span>
                    </button>
                  )}

                  {templates.length === 0 ? (
                    <div className="p-3 text-center text-gray-400 text-xs">
                      No templates created yet. Go to Templates in the sidebar to create one.
                    </div>
                  ) : (
                    <div className="max-h-56 overflow-y-auto space-y-1">
                      {templates.map((tpl) => {
                        const isCurrent = activeTemplate?.name === tpl.name;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => applyTemplate(tpl)}
                            className={`w-full text-left p-2 rounded-lg transition group cursor-pointer ${
                              isCurrent
                                ? "bg-emerald-50/90 border border-emerald-200"
                                : "hover:bg-gray-50 border border-transparent"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-gray-900 group-hover:text-emerald-700 truncate">
                                {tpl.name}
                              </span>
                              {isCurrent && (
                                <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded-full">
                                  Active
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-gray-500 truncate mt-0.5">
                              Subject: {tpl.subject}
                            </div>
                            {tpl.attachments && tpl.attachments.length > 0 && (
                              <div className="text-[10px] text-emerald-700 font-medium flex items-center space-x-1 mt-1">
                                <Paperclip className="w-2.5 h-2.5" />
                                <span>{tpl.attachments.length} attachment{tpl.attachments.length === 1 ? "" : "s"}</span>
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Attachment Trigger Button (Paperclip) */}
            <input
              type="file"
              ref={attachmentInputRef}
              onChange={handleAttachmentUpload}
              className="hidden"
              multiple
            />
            <button
              type="button"
              onClick={() => attachmentInputRef.current?.click()}
              className="p-2 rounded-full hover:bg-gray-100 text-emerald-600 transition flex items-center cursor-pointer relative"
              title="Attach file"
            >
              <Paperclip className="w-4 h-4" />
              {attachments.length > 0 && (
                <span className="text-[10px] font-bold ml-0.5 bg-emerald-100 text-emerald-800 rounded-full px-1.5 py-0.2">
                  {attachments.length}
                </span>
              )}
            </button>

            {/* Send Later trigger button (Matches Figma Screenshot - direct Send button removed) */}
            <Button
              type="button"
              variant={scheduledAt ? "secondary" : "outline"}
              pill
              size="sm"
              disabled={loading}
              loading={loading}
              onClick={() => setShowSendLaterPopup(!showSendLaterPopup)}
              className={
                scheduledAt
                  ? "bg-amber-50 border-amber-400 text-amber-800 font-semibold text-xs"
                  : "border-emerald-600 text-emerald-700 hover:bg-emerald-50 text-xs font-semibold px-4"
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

            {/* Send Later Floating Popup Card */}
            {showSendLaterPopup && (
              <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-xl shadow-xl border border-gray-100 p-4 z-50 text-xs">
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

                <div className="space-y-1 mb-3 pt-1 border-t border-gray-100">
                  <p className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold px-1">
                    Presets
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

                <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => {
                      setScheduledAt("");
                      setShowSendLaterPopup(false);
                      handleSubmit("");
                    }}
                    className="text-xs text-gray-600 hover:text-emerald-700 font-semibold underline px-1 cursor-pointer"
                    title="Send immediately now without scheduling"
                  >
                    Send Now
                  </button>

                  <div className="flex items-center space-x-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowSendLaterPopup(false)}
                      className="text-gray-500 hover:text-gray-700 text-xs px-2.5 py-1"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      pill
                      disabled={loading}
                      loading={loading}
                      onClick={() => {
                        setShowSendLaterPopup(false);
                        handleSubmit();
                      }}
                      className="text-xs px-3.5 py-1 font-semibold"
                    >
                      {scheduledAt ? "Schedule & Confirm" : "Confirm"}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Form Body */}
        <div className="flex-1 overflow-y-auto px-8 py-6 pb-14 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {activeTemplate && (
            <div className="p-2.5 bg-emerald-50/90 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-center justify-between animate-in fade-in">
              <div className="flex items-center space-x-2 truncate mr-2">
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="truncate">
                  Template active: <strong>{activeTemplate.name}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={clearAppliedTemplate}
                className="text-xs text-rose-600 hover:text-rose-800 font-semibold hover:underline shrink-0 cursor-pointer flex items-center space-x-1"
                title="Remove template and clear subject, body & attachments"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Remove &amp; Clear</span>
              </button>
            </div>
          )}

          {templateNotification && !activeTemplate && (
            <div className="p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-700 flex items-center space-x-2 animate-in fade-in">
              <Sparkles className="w-4 h-4 text-gray-500 shrink-0" />
              <span>{templateNotification}</span>
            </div>
          )}

          {/* From Field */}
          <div className="flex items-center text-xs">
            <span className="w-20 font-medium text-gray-500 shrink-0">From</span>
            <div className="inline-flex items-center px-3 py-1.5 rounded-full bg-gray-100 text-gray-800 font-medium">
              <span>{sender}</span>
            </div>
          </div>

          {/* To Field with Email Pills + Inline Type + CSV/List Upload */}
          <div className="flex items-start text-xs border-b border-gray-100 pb-3 pt-1">
            <span className="w-20 font-medium text-gray-500 shrink-0 pt-1.5">To</span>

            <div
              className="flex-1 flex flex-wrap items-center gap-1.5 min-w-0 cursor-text"
              onClick={() => recipientInputRef.current?.focus()}
            >
              {/* Rendered Email Pills */}
              {recipients.map((email, idx) => (
                <span
                  key={`${email}-${idx}`}
                  className="inline-flex items-center space-x-1 bg-emerald-50 text-emerald-900 border border-emerald-200/90 rounded-full px-2.5 py-1 text-xs font-medium animate-in fade-in"
                >
                  <span className="truncate max-w-[200px]">{email}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeRecipient(idx);
                    }}
                    className="text-emerald-700 hover:text-emerald-950 ml-1 rounded-full p-0.5 hover:bg-emerald-100 transition cursor-pointer"
                    aria-label={`Remove ${email}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}

              {/* Direct Email Input - Press Enter or Comma to create pill */}
              <input
                ref={recipientInputRef}
                type="text"
                value={recipientInput}
                onChange={(e) => setRecipientInput(e.target.value)}
                onKeyDown={handleRecipientKeyDown}
                onPaste={handleRecipientPaste}
                onBlur={() => {
                  if (recipientInput.trim() && isValidEmail(recipientInput.trim())) {
                    addRecipients(recipientInput.trim());
                    setRecipientInput("");
                  }
                }}
                placeholder={
                  recipients.length === 0
                    ? "Type email and press Enter (or upload list)..."
                    : "Add another email..."
                }
                className="flex-1 min-w-[160px] py-1 text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none bg-transparent"
              />
            </div>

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
              className="flex items-center space-x-1 text-emerald-600 hover:text-emerald-700 font-semibold text-xs ml-3 cursor-pointer shrink-0 pt-1"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload List</span>
            </button>
          </div>

          {/* Leads Detected Count Pill */}
          {recipients.length > 0 && (
            <div className="ml-20 flex items-center justify-between text-xs text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
              <div className="flex items-center space-x-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  <strong>{recipients.length}</strong> recipient{recipients.length === 1 ? "" : "s"} ready for dispatch
                </span>
              </div>
              <button
                type="button"
                onClick={() => setRecipients([])}
                className="text-xs text-rose-600 hover:text-rose-700 font-medium ml-2 cursor-pointer"
              >
                Clear all
              </button>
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
              className="flex-1 text-gray-900 placeholder:text-gray-400 focus:outline-none text-xs"
            />
          </div>

          {/* Throttling Limits Configuration (Delay & Hourly Limit - Exactly matching user screenshot) */}
          <div className="flex items-center space-x-6 text-xs text-gray-700 pt-1">
            <div className="flex items-center space-x-3">
              <span className="font-medium text-gray-700">Delay between 2 emails</span>
              <input
                type="number"
                min="0"
                value={delaySeconds}
                onChange={(e) => setDelaySeconds(e.target.value)}
                placeholder="00"
                className="w-14 px-2 py-1 text-center border border-gray-200 rounded-lg text-xs font-mono font-medium focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center space-x-3">
              <span className="font-medium text-gray-700">Hourly Limit</span>
              <input
                type="number"
                min="0"
                value={hourlyLimit}
                onChange={(e) => setHourlyLimit(e.target.value)}
                placeholder="00"
                className="w-14 px-2 py-1 text-center border border-gray-200 rounded-lg text-xs font-mono font-medium focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Rich Body Editor Container (WYSIWYG Toolbar matching uploaded design) */}
          <RichTextEditor
            value={body}
            onChange={setBody}
            placeholder="Type Your Reply..."
            minHeight="180px"
          />

          {/* Large Attachment Preview Cards (Matches design in uploaded tennis player screenshot, no Cloudinary mention) */}
          {(attachments.length > 0 || uploadingAttachment) && (
            <div className="space-y-3 pt-3 border-t border-gray-100">
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span className="font-semibold text-gray-700 flex items-center space-x-1.5">
                  <Paperclip className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Attachments ({attachments.length})</span>
                </span>
                {uploadingAttachment && (
                  <span className="text-emerald-600 animate-pulse font-medium text-[11px]">
                    Uploading attachment...
                  </span>
                )}
              </div>

              {/* Large cards grid */}
              <div className="flex flex-wrap gap-4">
                {attachments.map((att, idx) => {
                  const isImage =
                    att.contentType?.startsWith("image/") ||
                    /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(att.filename);

                  return (
                    <div
                      key={`${att.url}-${idx}`}
                      className="relative group w-48 rounded-2xl overflow-hidden border border-gray-200/90 bg-white shadow-xs hover:shadow-md hover:border-gray-300 transition shrink-0"
                    >
                      {/* Top Preview Section */}
                      <div className="w-full h-28 bg-gray-100 overflow-hidden relative">
                        {isImage ? (
                          <a
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full h-full block cursor-pointer"
                          >
                            <img
                              src={att.url}
                              alt={att.filename}
                              className="w-full h-full object-cover transition duration-200 group-hover:scale-105"
                            />
                          </a>
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-3 text-emerald-700 bg-emerald-50/70">
                            <FileText className="w-8 h-8 mb-1 text-emerald-600" />
                            <span className="text-[10px] font-semibold text-emerald-800 uppercase tracking-wider">
                              {(att.filename.split(".").pop() || "FILE").slice(0, 4)}
                            </span>
                          </div>
                        )}

                        {/* Remove Attachment Button */}
                        <button
                          type="button"
                          onClick={() => removeAttachment(idx)}
                          className="absolute top-1.5 right-1.5 p-1 bg-black/60 hover:bg-rose-600 text-white rounded-full transition shadow-xs cursor-pointer opacity-80 group-hover:opacity-100"
                          title="Remove attachment"
                          aria-label={`Remove ${att.filename}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Bottom Details Section (White card with filename & size) */}
                      <div className="p-3 bg-white">
                        <p className="text-xs font-semibold text-gray-900 truncate">
                          {att.filename}
                        </p>
                        <p className="text-[11px] text-gray-400 mt-0.5 font-medium">
                          {formatBytes(att.size)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}