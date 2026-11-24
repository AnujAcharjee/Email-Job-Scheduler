"use client";

import React, { useEffect, useState } from "react";
import { MessageSquare, CheckCircle, AlertTriangle, Send } from "lucide-react";
import { api, type SlackStatus } from "../lib/api";

export function SlackSettingsView() {
  const [status, setStatus] = useState<SlackStatus | null>(null);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [channelName, setChannelName] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loadStatus = async () => {
    try {
      const res = await api.getSlackStatus();
      setStatus(res);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webhookUrl.trim()) return;

    setLoading(true);
    setMessage(null);
    try {
      const res = await api.connectSlack(webhookUrl.trim(), channelName.trim() || undefined);
      setMessage(res.message);
      await loadStatus();
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleTestNotification = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const res = await api.testSlackNotification();
      setMessage(res.message);
    } catch (err: any) {
      setMessage(`Test failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    setLoading(true);
    try {
      await api.disconnectSlack();
      await loadStatus();
      setMessage("Slack disconnected.");
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 p-8 overflow-y-auto max-w-3xl text-gray-900 dark:text-gray-100">
      <div className="mb-8">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">Slack Alerts Integration</h2>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
          Receive real-time alerts whenever a sender hits their hourly limit or experiences permanent delivery failure.
        </p>
      </div>

      {/* Connection Status Card */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-xs mb-6 transition-colors">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Slack Webhook</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {status?.connected
                  ? `Connected to channel: #${status.channel || "general"}`
                  : "Not connected"}
              </p>
            </div>
          </div>

          <div>
            {status?.connected ? (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400">
                <CheckCircle className="w-3.5 h-3.5 mr-1 text-emerald-600 dark:text-emerald-400" />
                Active
              </span>
            ) : (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-400">
                Disconnected
              </span>
            )}
          </div>
        </div>

        {message && (
          <div className="mb-4 p-3 rounded-xl bg-gray-50 dark:bg-slate-800/80 border border-gray-200 dark:border-slate-700 text-xs text-gray-800 dark:text-gray-200">
            {message}
          </div>
        )}

        {status?.connected ? (
          <div className="flex items-center space-x-3 pt-2">
            <button
              onClick={handleTestNotification}
              disabled={loading}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-semibold transition flex items-center space-x-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send Test Notification</span>
            </button>
            <button
              onClick={handleDisconnect}
              disabled={loading}
              className="px-4 py-2 border border-gray-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
            >
              Disconnect
            </button>
          </div>
        ) : (
          <form onSubmit={handleConnect} className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300 block mb-1">
                Slack Incoming Webhook URL
              </label>
              <input
                type="url"
                required
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://hooks.slack.com/services/T00/B00/XXXX"
                className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl text-xs text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-purple-500 font-mono"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300 block mb-1">
                Channel Name (optional)
              </label>
              <input
                type="text"
                value={channelName}
                onChange={(e) => setChannelName(e.target.value)}
                placeholder="email-alerts"
                className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl text-xs text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:border-purple-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
            >
              {loading ? "Connecting..." : "Connect Slack"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
