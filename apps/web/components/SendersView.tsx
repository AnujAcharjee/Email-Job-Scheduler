"use client";

import React, { useEffect, useState } from "react";
import {
  MailCheck,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  Server,
} from "lucide-react";
import { Button } from "@repo/ui";
import { api, type SenderRecord } from "../lib/api";
import { useAuth } from "../context/AuthContext";

export function SendersView() {
  const { user } = useAuth();
  const [senders, setSenders] = useState<SenderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [creatingEthereal, setCreatingEthereal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Add SMTP Sender form state
  const [showForm, setShowForm] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [provider, setProvider] = useState<"ETHEREAL" | "GMAIL" | "SMTP">("ETHEREAL");
  const [smtpHost, setSmtpHost] = useState("smtp.ethereal.email");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [hourlyLimit, setHourlyLimit] = useState("50");

  const loadSenders = async () => {
    try {
      setLoading(true);
      const res = await api.getSenders();
      setSenders(res.senders || []);
    } catch (err: any) {
      setError(err.message || "Failed to load sender accounts");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSenders();
  }, []);

  const handleProviderChange = (next: "ETHEREAL" | "GMAIL" | "SMTP") => {
    setProvider(next);
    if (next === "ETHEREAL") {
      setSmtpHost("smtp.ethereal.email");
      setSmtpPort("587");
    } else if (next === "GMAIL") {
      setSmtpHost("smtp.gmail.com");
      setSmtpPort("465");
    } else {
      setSmtpHost("");
      setSmtpPort("587");
    }
  };

  const handleAddSender = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);

    try {
      const parsedPort = parseInt(smtpPort, 10) || 587;
      const res = await api.addSender({
        email: email.trim(),
        name: name.trim() || undefined,
        provider,
        smtpHost: smtpHost.trim(),
        smtpPort: parsedPort,
        smtpUser: smtpUser.trim(),
        smtpPass,
        smtpSecure: parsedPort === 465,
        hourlyLimit: parseInt(hourlyLimit, 10) || 50,
      });

      setSuccess(`Verified and connected ${res.sender.email}`);
      setEmail("");
      setName("");
      setSmtpUser("");
      setSmtpPass("");
      setShowForm(false);
      await loadSenders();
    } catch (err: any) {
      setError(err.message || "SMTP verification failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateEthereal = async () => {
    setError(null);
    setSuccess(null);
    setCreatingEthereal(true);

    try {
      const res = await api.createEtherealSender({ hourlyLimit: 50 });
      setSuccess(`Provisioned & verified Ethereal sender: ${res.sender.email}`);
      await loadSenders();
    } catch (err: any) {
      setError(err.message || "Failed to create Ethereal sender");
    } finally {
      setCreatingEthereal(false);
    }
  };

  const handleDelete = async (id: string, senderEmail: string) => {
    setError(null);
    setSuccess(null);
    try {
      await api.deleteSender(id);
      setSuccess(`Removed sender ${senderEmail}`);
      await loadSenders();
    } catch (err: any) {
      setError(err.message || "Failed to remove sender");
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-slate-950 p-8 transition-colors">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 dark:border-slate-800 pb-5">
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
              <MailCheck className="w-5 h-5 text-emerald-600" />
              <span>Verified Senders</span>
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Connect and verify SMTP sender accounts. All verified senders appear in the Compose &ldquo;From&rdquo; dropdown.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleCreateEthereal}
              disabled={creatingEthereal}
              className="inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-2 rounded-full text-xs font-semibold border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 disabled:opacity-50 transition cursor-pointer"
            >
              {creatingEthereal ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>Instant Ethereal Sender</span>
            </button>

            <button
              type="button"
              onClick={() => setShowForm(!showForm)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-2 rounded-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Connect SMTP</span>
            </button>
          </div>
        </div>

        {/* Alerts */}
        {error && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Connect SMTP Form */}
        {showForm && (
          <form
            onSubmit={handleAddSender}
            className="p-5 bg-gray-50/70 dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                <Server className="w-4 h-4 text-emerald-600" />
                <span>Verify & Connect SMTP Account</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-medium text-gray-600 dark:text-gray-400 mb-1">
                  Provider Preset
                </label>
                <select
                  value={provider}
                  onChange={(e) => handleProviderChange(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-emerald-500"
                >
                  <option value="ETHEREAL">Ethereal Email</option>
                  <option value="GMAIL">Gmail (App Password)</option>
                  <option value="SMTP">Custom SMTP</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-gray-600 dark:text-gray-400 mb-1">
                  Sender Email *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="sales@domain.com"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-medium text-gray-600 dark:text-gray-400 mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex (Outbound)"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-medium text-gray-600 dark:text-gray-400 mb-1">
                  SMTP Host *
                </label>
                <input
                  type="text"
                  required
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                  placeholder="smtp.ethereal.email"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-medium text-gray-600 dark:text-gray-400 mb-1">
                  SMTP Port *
                </label>
                <input
                  type="number"
                  required
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-medium text-gray-600 dark:text-gray-400 mb-1">
                  Hourly Limit
                </label>
                <input
                  type="number"
                  min="1"
                  value={hourlyLimit}
                  onChange={(e) => setHourlyLimit(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-medium text-gray-600 dark:text-gray-400 mb-1">
                  SMTP Username *
                </label>
                <input
                  type="text"
                  required
                  value={smtpUser}
                  onChange={(e) => setSmtpUser(e.target.value)}
                  placeholder="SMTP user / email"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-medium text-gray-600 dark:text-gray-400 mb-1">
                  SMTP Password / App Password *
                </label>
                <input
                  type="password"
                  required
                  value={smtpPass}
                  onChange={(e) => setSmtpPass(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 whitespace-nowrap px-5 py-2 rounded-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 transition cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>Verifying SMTP...</span>
                  </>
                ) : (
                  <span>Verify & Add Sender</span>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Senders List */}
        {loading ? (
          <div className="space-y-3">
            {[...Array(2)].map((_, idx) => (
              <div
                key={idx}
                className="h-16 bg-gray-50 dark:bg-slate-900 rounded-2xl animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {senders.map((s) => {
              const isPrimary =
                user?.email && s.email.toLowerCase() === user.email.toLowerCase();
              return (
                <div
                  key={s.id}
                  className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-2xl shadow-xs"
                >
                  <div className="flex items-center space-x-3.5 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold text-xs shrink-0">
                      {s.email[0]?.toUpperCase() || "S"}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-xs font-semibold text-gray-900 dark:text-gray-100 truncate">
                          {s.email}
                        </p>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                          <CheckCircle2 className="w-3 h-3" />
                          Verified
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-400">
                          {s.provider}
                        </span>
                        {isPrimary && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300">
                            Account Default
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                        {s.smtpHost ? `${s.smtpHost}:${s.smtpPort}` : "Auto Ethereal"} • Limit:{" "}
                        {s.hourlyLimit}/hr
                      </p>
                    </div>
                  </div>

                  {!isPrimary && (
                    <button
                      onClick={() => handleDelete(s.id, s.email)}
                      className="p-2 text-gray-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
                      title="Remove sender"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
