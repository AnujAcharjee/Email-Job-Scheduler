"use client";

import React, { useEffect, useState } from "react";
import { FileText, Plus, Pencil, Trash2, X, Check, AlertCircle } from "lucide-react";
import { Button, Input } from "@repo/ui";
import { api, type EmailTemplate } from "../lib/api";

interface TemplatesViewProps {
  onUseTemplate?: (template: EmailTemplate) => void;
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
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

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
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !subject.trim() || !body.trim()) return;

    setSubmitting(true);
    try {
      await api.createTemplate({ name: name.trim(), subject: subject.trim(), body: body.trim() });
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
    <div className="flex-1 p-8 overflow-y-auto max-w-4xl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Email Templates</h2>
          <p className="text-xs text-gray-500 mt-1">
            Create and manage reusable email copy with variable placeholders like <code>&#123;&#123;name&#125;&#125;</code>.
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
          className="bg-white p-6 rounded-2xl border border-emerald-100 shadow-md mb-8 space-y-4 text-xs animate-in fade-in duration-150"
        >
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <h3 className="font-semibold text-gray-900 text-sm">
              {isCreating ? "Create New Email Template" : `Edit Template: ${editingTemplate?.name}`}
            </h3>
            <button
              type="button"
              onClick={resetForm}
              className="text-gray-400 hover:text-gray-600 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div>
            <label className="font-semibold text-gray-700 block mb-1">Template Name</label>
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
            <textarea
              rows={5}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Hi {{name}}, I noticed your recent work at..."
              className="w-full px-3.5 py-2 border border-gray-200 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition"
            />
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
            Create reusable copy with custom placeholders to speed up your outreach.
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
              className={`bg-white p-5 rounded-2xl border transition space-y-3 relative group shadow-xs ${
                editingTemplate?.id === tpl.id
                  ? "border-emerald-500 ring-2 ring-emerald-500/20"
                  : "border-gray-100 hover:border-gray-200"
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-2 text-emerald-700 min-w-0 mr-2">
                  <FileText className="w-4 h-4 shrink-0" />
                  <h4 className="font-semibold text-sm text-gray-900 truncate">{tpl.name}</h4>
                </div>

                {/* Actions: Edit & Delete */}
                <div className="flex items-center space-x-1 shrink-0">
                  <button
                    onClick={() => startEdit(tpl)}
                    className="p-1.5 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition"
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
                    className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition disabled:opacity-50"
                    title="Delete template"
                    aria-label={`Delete ${tpl.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-0.5">
                  Subject
                </p>
                <p className="text-xs font-medium text-gray-800 truncate">
                  {tpl.subject}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-0.5">
                  Body Preview
                </p>
                <p className="text-xs text-gray-500 line-clamp-3 bg-gray-50/70 p-2.5 rounded-xl border border-gray-100 font-mono text-[11px]">
                  {tpl.body}
                </p>
              </div>

              <div className="pt-1 flex items-center justify-between text-[11px] text-gray-400">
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
                <div className="flex items-center space-x-3">
                  {onUseTemplate && (
                    <button
                      onClick={() => onUseTemplate(tpl)}
                      className="text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-full font-semibold text-[11px] transition cursor-pointer"
                    >
                      Use in Compose &rarr;
                    </button>
                  )}
                  <button
                    onClick={() => startEdit(tpl)}
                    className="text-gray-500 hover:text-emerald-700 font-medium text-xs cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
