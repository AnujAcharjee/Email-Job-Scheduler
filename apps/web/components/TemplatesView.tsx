"use client";

import React, { useEffect, useState } from "react";
import { FileText, Plus, Check } from "lucide-react";
import { api, type EmailTemplate } from "../lib/api";

export function TemplatesView() {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [message, setMessage] = useState<string | null>(null);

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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !subject.trim() || !body.trim()) return;

    try {
      await api.createTemplate({ name, subject, body });
      setName("");
      setSubject("");
      setBody("");
      setIsCreating(false);
      setMessage("Template created successfully!");
      await loadTemplates();
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    }
  };

  return (
    <div className="flex-1 p-8 overflow-y-auto max-w-4xl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Email Templates</h2>
          <p className="text-xs text-gray-500 mt-1">
            Create reusable email copy with variable placeholders like <code>&#123;&#123;name&#125;&#125;</code>.
          </p>
        </div>
        <button
          onClick={() => setIsCreating(true)}
          className="flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-semibold hover:bg-emerald-700 transition"
        >
          <Plus className="w-4 h-4" />
          <span>New Template</span>
        </button>
      </div>

      {message && (
        <div className="mb-6 p-3 bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 rounded-xl">
          {message}
        </div>
      )}

      {/* Creation Modal / Inline Form */}
      {isCreating && (
        <form
          onSubmit={handleCreate}
          className="bg-white p-6 rounded-2xl border border-gray-200 shadow-md mb-8 space-y-4 text-xs"
        >
          <h3 className="font-semibold text-gray-900 text-sm">Create Email Template</h3>
          <div>
            <label className="font-medium text-gray-700 block mb-1">Template Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Cold Outreach Intro"
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="font-medium text-gray-700 block mb-1">Subject Line</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Quick question for {{name}}"
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="font-medium text-gray-700 block mb-1">Body</label>
            <textarea
              rows={5}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Hi {{name}}, I noticed your recent work at..."
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div className="flex justify-end space-x-2 pt-2">
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="px-4 py-2 text-gray-500 hover:text-gray-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 transition"
            >
              Save Template
            </button>
          </div>
        </form>
      )}

      {/* Templates List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {templates.map((tpl) => (
          <div
            key={tpl.id}
            className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs hover:border-gray-200 transition space-y-2"
          >
            <div className="flex items-center space-x-2 text-emerald-700">
              <FileText className="w-4 h-4" />
              <h4 className="font-semibold text-sm text-gray-900 truncate">{tpl.name}</h4>
            </div>
            <p className="text-xs font-medium text-gray-800 truncate">
              Subject: {tpl.subject}
            </p>
            <p className="text-xs text-gray-500 line-clamp-2">{tpl.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
