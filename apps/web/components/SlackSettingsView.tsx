"use client";

import React, { useEffect, useState } from "react";
import { MessageSquare, CheckCircle, Send, ExternalLink, RefreshCw } from "lucide-react";
import { api, type SlackStatus } from "../lib/api";

export function SlackSettingsView() {
  const [status, setStatus] = useState<SlackStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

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

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const slackResult = params.get("slack");
      const reason = params.get("reason");

      if (slackResult === "connected") {
        setMessage({
          type: "success",
          text: "Slack workspace connected successfully via OAuth!",
        });
        window.history.replaceState({}, "", "/?tab=slack");
      } else if (slackResult === "error") {
        setMessage({
          type: "error",
          text: `Slack connection failed${reason ? `: ${reason.replace(/_/g, " ")}` : "."}`,
        });
        window.history.replaceState({}, "", "/?tab=slack");
      }
    }
  }, []);

  const handleOAuthConnect = async () => {
    setOauthLoading(true);
    setMessage(null);
    try {
      const res = await api.getSlackOAuthUrl();
      if (res.success && res.url) {
        window.location.href = res.url;
      }
    } catch (err: any) {
      setMessage({
        type: "error",
        text: err.message || "Failed to start Slack OAuth flow.",
      });
      setOauthLoading(false);
    }
  };

  const handleTestNotification = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const res = await api.testSlackNotification();
      setMessage({ type: "success", text: res.message });
    } catch (err: any) {
      setMessage({ type: "error", text: `Test failed: ${err.message}` });
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    setLoading(true);
    try {
      await api.disconnectSlack();
      await loadStatus();
      setMessage({ type: "success", text: "Slack disconnected." });
    } catch (err: any) {
      setMessage({ type: "error", text: `Error: ${err.message}` });
    } finally {
      setLoading(false);
    }
  };

  const connectedChannel = status?.connection?.channelName;
  const connectedWorkspace = status?.connection?.workspaceName;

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
              <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Slack Integration</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {status?.connected
                  ? `Connected${connectedWorkspace ? ` to ${connectedWorkspace}` : ""}${
                      connectedChannel ? ` (#${connectedChannel})` : ""
                    }`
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
          <div
            className={`mb-4 p-3 rounded-xl border text-xs ${
              message.type === "error"
                ? "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200"
                : "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
            }`}
          >
            {message.text}
          </div>
        )}

        {status?.connected ? (
          <div className="space-y-4 pt-2">
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={handleTestNotification}
                disabled={loading || oauthLoading}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-semibold transition flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Test Notification</span>
              </button>
              <button
                onClick={handleOAuthConnect}
                disabled={loading || oauthLoading}
                className="px-4 py-2 border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-semibold hover:bg-gray-50 dark:hover:bg-slate-800 transition flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${oauthLoading ? "animate-spin" : ""}`} />
                <span>{oauthLoading ? "Redirecting..." : "Reconnect / Change Channel"}</span>
              </button>
              <button
                onClick={handleDisconnect}
                disabled={loading || oauthLoading}
                className="px-4 py-2 border border-gray-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer disabled:opacity-50"
              >
                Disconnect
              </button>
            </div>
          </div>
        ) : (
          <div className="pt-2">
            <div className="p-4 rounded-xl bg-gray-50 dark:bg-slate-800/50 border border-gray-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h4 className="text-xs font-semibold text-gray-900 dark:text-gray-100">
                  Connect with Slack OAuth
                </h4>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                  Authorize the app and pick a Slack channel directly from your workspace.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOAuthConnect}
                disabled={oauthLoading || loading}
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition flex items-center justify-center space-x-2 shrink-0 cursor-pointer disabled:opacity-50"
              >
                <span>{oauthLoading ? "Redirecting to Slack..." : "Connect Slack"}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
