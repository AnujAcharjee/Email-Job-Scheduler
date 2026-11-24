"use client";

import React, { useEffect, useState, useRef } from "react";
import { FileText, Plus, Pencil, Trash2, X, Check, AlertCircle, Paperclip } from "lucide-react";
import { Button } from "@repo/ui";
import { api, type EmailTemplate } from "../lib/api";
import { RichTextEditor } from "./RichTextEditor";

interface TemplatesViewProps {
  onUseTemplate?: (template: EmailTemplate) => void;
}

interface TemplateAttachment {
  filename: string;
  url: string;
  size: number;
  contentType?: string;
}

export function TemplatesView({ onUseTemplate }: TemplatesViewProps = {}) {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null);

  // Form states
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [attachments, setAttachments] = useState<TemplateAttachment[]>([]);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  const loadTemplates = async () => {
    setLoading(true);
    try {
      const res = await api.getTemplates();
      if (res.success) {
        setTemplates(res.templates);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTemplates();
  }, []);

  const resetForm = () => {
    setName("");
    setSubject("");
    setBody("");
    setAttachments([]);
    setIsCreating(false);
    setEditingTemplate(null);
  };

  const startCreate = () => {
    resetForm();
    setIsCreating(true);
  };

  const startEdit = (tpl: EmailTemplate) => {
    setIsCreating(false);
    setEditingTemplate(tpl);
    setName(tpl.name);
    setSubject(tpl.subject);
    setBody(tpl.body);
    setAttachments((tpl.attachments as TemplateAttachment[]) || []);
  };

  // Upload attachments for template
  const handleAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploadingAttachment(true);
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
      setMessage({ text: `Failed to upload: ${err.message}`, type: "error" });
    } finally {
      setUploadingAttachment(false);
      if (e.target) e.target.value = "";
    }
  };

  const removeAttachment = (indexToRemove: number) => {
    setAttachments((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !subject.trim() || !body.trim()) return;

    setSubmitting(true);
    try {
      await api.createTemplate({
        name: name.trim(),
        subject: subject.trim(),
        body: body.trim(),
        attachments: attachments.length > 0 ? attachments : undefined,
      });
      resetForm();
      setMessage({ text: "Template created successfully!", type: "success" });
      await loadTemplates();
    } catch (err: any) {
      setMessage({ text: `Failed to create: ${err.message}`, type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTemplate || !name.trim() || !subject.trim() || !body.trim()) return;

    setSubmitting(true);
    try {
      await api.updateTemplate(editingTemplate.id, {
        name: name.trim(),
        subject: subject.trim(),
        body: body.trim(),
        attachments: attachments.length > 0 ? attachments : [],
      });
      resetForm();
      setMessage({ text: "Template updated successfully!", type: "success" });
      await loadTemplates();
    } catch (err: any) {
      setMessage({ text: `Failed to update: ${err.message}`, type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (templateId: string) => {
    setDeletingId(templateId);
    try {
      await api.deleteTemplate(templateId);
      if (editingTemplate?.id === templateId) {
        resetForm();
      }
      setMessage({ text: "Template deleted successfully!", type: "success" });
      await loadTemplates();
    } catch (err: any) {
      setMessage({ text: `Failed to delete: ${err.message}`, type: "error" });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="flex-1 p-8 overflow-y-auto max-w-4xl text-gray-900 dark:text-gray-100">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Email Templates</h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Create and manage reusable email copy with attachments and variable placeholders like <code>&#123;&#123;name&#125;&#125;</code>.
          </p>
        </div>
        <Button
          onClick={startCreate}
          variant="primary"
          size="sm"
          pill
          icon={<Plus className="w-4 h-4" />}
          className="shadow-sm text-xs font-semibold"
        >
          New Template
        </Button>
      </div>

      {message && (
        <div
          className={`mb-6 p-3 rounded-xl text-xs flex items-center justify-between border ${
            message.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <div className="flex items-center space-x-2">
            {message.type === "success" ? (
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
          <button
            onClick={() => setMessage(null)}
            className="text-gray-400 hover:text-gray-600 p-0.5"
            aria-label="Dismiss message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Creation / Edit Form */}
      {(isCreating || editingTemplate) && (
        <form
          onSubmit={isCreating ? handleCreate : handleUpdate}
          className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-emerald-100 dark:border-slate-800 shadow-md mb-8 space-y-4 text-xs animate-in fade-in duration-150 transition-colors"
        >
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-slate-800 pb-3">
            <h3 className="font-semibold text-gray-900 dark:text-white text-sm">
              {isCreating ? "Create New Email Template" : `Edit Template: ${editingTemplate?.name}`}
            </h3>
            <button
              type="button"
              onClick={resetForm}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div>
            <label className="font-semibold text-gray-700 dark:text-gray-300 block mb-1">Template Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Cold Outreach Intro"
              className="w-full px-3.5 py-2 border border-gray-200 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition"
            />
          </div>

          <div>
            <label className="font-semibold text-gray-700 block mb-1">Subject Line</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Quick question for {{name}}"
              className="w-full px-3.5 py-2 border border-gray-200 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition"
            />
          </div>

          <div>
            <label className="font-semibold text-gray-700 block mb-1">Body</label>
            <RichTextEditor
              value={body}
              onChange={setBody}
              placeholder="Hi {{name}}, I noticed your recent work at..."
              minHeight="140px"
            />
          </div>

          {/* Template Attachments Section */}
          <div className="space-y-2 pt-2 border-t border-gray-100">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-gray-700 flex items-center space-x-1.5">
                <Paperclip className="w-3.5 h-3.5 text-emerald-600" />
                <span>Attachments ({attachments.length})</span>
              </label>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAttachment}
                className="inline-flex items-center space-x-1 px-3 py-1 rounded-full border border-gray-200 hover:border-emerald-500 text-gray-700 hover:text-emerald-700 hover:bg-emerald-50/50 text-xs font-medium transition cursor-pointer"
              >
                <Paperclip className="w-3 h-3 text-emerald-600" />
                <span>{uploadingAttachment ? "Uploading..." : "Attach File"}</span>
              </button>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleAttachmentUpload}
                className="hidden"
                multiple
              />
            </div>

            {/* Large Attachment Preview Cards in Template Editor */}
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-3 pt-1">
                {attachments.map((att, idx) => {
                  const isImage =
                    att.contentType?.startsWith("image/") ||
                    /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(att.filename);

                  return (
                    <div
                      key={`${att.url}-${idx}`}
                      className="relative group w-48 rounded-2xl overflow-hidden border border-gray-200/90 bg-white shadow-xs shrink-0"
                    >
                      <div className="w-full h-24 bg-gray-100 overflow-hidden relative">
                        {isImage ? (
                          <img
                            src={att.url}
                            alt={att.filename}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-2.5 text-emerald-700 bg-emerald-50/60">
                            <FileText className="w-6 h-6 mb-1 text-emerald-600" />
                            <span className="text-[10px] font-semibold text-gray-800 uppercase tracking-wider">
                              {(att.filename.split(".").pop() || "FILE").slice(0, 4)}
                            </span>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => removeAttachment(idx)}
                          className="absolute top-1.5 right-1.5 p-1 bg-black/60 hover:bg-rose-600 text-white rounded-full transition shadow-xs cursor-pointer opacity-80 group-hover:opacity-100"
                          title="Remove attachment"
                          aria-label={`Remove ${att.filename}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="p-2.5 bg-white">
                        <p className="text-[11px] font-semibold text-gray-900 truncate">
                          {att.filename}
                        </p>
                        <p className="text-[10px] text-gray-400 mt-0.5">
                          {formatBytes(att.size)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end space-x-2 pt-2 border-t border-gray-100">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetForm}
              className="text-gray-600"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={submitting}
              className="font-semibold"
            >
              {isCreating ? "Create Template" : "Save Changes"}
            </Button>
          </div>
        </form>
      )}

      {/* Templates Grid List */}
      {loading ? (
        <div className="py-12 text-center text-xs text-gray-400">
          Loading templates...
        </div>
      ) : templates.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-gray-200 p-8">
          <FileText className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-gray-800">No email templates yet</p>
          <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
            Create reusable copy with custom placeholders and attachments to speed up your outreach.
          </p>
          <Button
            onClick={startCreate}
            variant="outline"
            size="sm"
            pill
            icon={<Plus className="w-3.5 h-3.5" />}
            className="mt-4 text-xs font-semibold"
          >
            Create Your First Template
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className={`bg-white dark:bg-slate-900 p-5 rounded-2xl border transition space-y-3 relative group shadow-xs ${
                editingTemplate?.id === tpl.id
                  ? "border-emerald-500 ring-2 ring-emerald-500/20"
                  : "border-gray-100 dark:border-slate-800 hover:border-gray-200 dark:hover:border-slate-700"
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-2 text-emerald-700 dark:text-emerald-400 min-w-0 mr-2">
                  <FileText className="w-4 h-4 shrink-0" />
                  <h4 className="font-semibold text-sm text-gray-900 dark:text-white truncate">{tpl.name}</h4>
                </div>

                {/* Actions: Edit & Delete */}
                <div className="flex items-center space-x-1 shrink-0">
                  <button
                    onClick={() => startEdit(tpl)}
                    className="p-1.5 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-lg transition cursor-pointer"
                    title="Edit template"
                    aria-label={`Edit ${tpl.name}`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    disabled={deletingId === tpl.id}
                    onClick={() => {
                      if (confirm(`Are you sure you want to delete template "${tpl.name}"?`)) {
                        handleDelete(tpl.id);
                      }
                    }}
                    className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition disabled:opacity-50 cursor-pointer"
                    title="Delete template"
                    aria-label={`Delete ${tpl.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-0.5">
                  Subject
                </p>
                <p className="text-xs font-medium text-gray-800 dark:text-gray-200 truncate">
                  {tpl.subject}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-0.5">
                  Body Preview
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-3 bg-gray-50/70 dark:bg-slate-800/60 p-2.5 rounded-xl border border-gray-100 dark:border-slate-800 font-mono text-[11px]">
                  {(tpl.body || "").replace(/<[^>]*>/g, " ").trim()}
                </p>
              </div>

              {/* Attachments indicator on template card */}
              {tpl.attachments && tpl.attachments.length > 0 && (
                <div className="flex items-center space-x-2 pt-1 border-t border-gray-100/60 dark:border-slate-800">
                  <span className="text-[10px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800 px-2 py-0.5 rounded-full font-medium inline-flex items-center space-x-1">
                    <Paperclip className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400" />
                    <span>{tpl.attachments.length} attachment{tpl.attachments.length === 1 ? "" : "s"}</span>
                  </span>
                  <div className="flex -space-x-1 overflow-hidden">
                    {tpl.attachments.slice(0, 3).map((att, i) => (
                      <div
                        key={i}
                        className="inline-block h-5 w-5 rounded-md ring-2 ring-white dark:ring-slate-900 overflow-hidden bg-gray-100 dark:bg-slate-800 shrink-0"
                        title={att.filename}
                      >
                        {att.contentType?.startsWith("image/") || /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(att.filename) ? (
                          <img src={att.url} alt={att.filename} className="h-full w-full object-cover" />
                        ) : (
                          <div className="h-full w-full bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center text-[8px] text-emerald-700 dark:text-emerald-400">
                            📄
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-1 flex items-center justify-between text-[11px] text-gray-400 dark:text-gray-500">
                <span>
                  {tpl.updatedAt
                    ? `Updated ${new Date(tpl.updatedAt).toLocaleDateString([], {
                        month: "short",
                        day: "numeric",
                      })}`
                    : `Created ${new Date(tpl.createdAt).toLocaleDateString([], {
                        month: "short",
                        day: "numeric",
                      })}`}
                </span>
                {onUseTemplate && (
                  <button
                    onClick={() => onUseTemplate(tpl)}
                    className="text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-950/80 px-2.5 py-1 rounded-full font-semibold text-[11px] transition cursor-pointer"
                  >
                    Use in Compose &rarr;
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}