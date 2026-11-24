"use client";

import React, { useEffect, useState } from "react";
import { Activity, RefreshCw, Server, AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { api, type QueueMetrics } from "../lib/api";

export function QueueMonitorView() {
  const [metrics, setMetrics] = useState<QueueMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  const loadMetrics = async () => {
    setLoading(true);
    try {
      const res = await api.getQueueStatus();
      if (res.success) {
        setMetrics(res.queue);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMetrics();
    const interval = setInterval(loadMetrics, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex-1 p-8 overflow-y-auto text-gray-900 dark:text-gray-100">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Queue Metrics &amp; Health</h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Real-time BullMQ Redis delayed queue metrics and worker concurrency
          </p>
        </div>
        <button
          onClick={loadMetrics}
          className="p-2 rounded-lg border border-gray-200 dark:border-slate-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800 transition cursor-pointer"
          title="Refresh"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-xs transition-colors">
          <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mb-2">
            <span>Active Jobs</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          </div>
          <p className="text-2xl font-black text-gray-900 dark:text-white font-mono">
            {metrics?.counts.active ?? 0}
          </p>
          <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1">Currently being dispatched</p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-xs transition-colors">
          <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mb-2">
            <span>Delayed (Scheduled)</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">
            {metrics?.counts.delayed ?? 0}
          </p>
          <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1">Awaiting scheduled timestamps</p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-xs transition-colors">
          <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mb-2">
            <span>Completed</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
            {metrics?.counts.completed ?? 0}
          </p>
          <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1">Total successfully sent</p>
        </div>
      </div>

      {/* Extended Counts */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 p-6 shadow-xs space-y-4 transition-colors">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Queue Infrastructure</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div className="p-3 bg-gray-50 dark:bg-slate-800/70 rounded-xl">
            <span className="text-gray-500 dark:text-gray-400 block mb-1">Queue Name</span>
            <span className="font-mono font-semibold text-gray-800 dark:text-gray-200">
              {metrics?.name || "email-dispatch-queue"}
            </span>
          </div>
          <div className="p-3 bg-gray-50 dark:bg-slate-800/70 rounded-xl">
            <span className="text-gray-500 dark:text-gray-400 block mb-1">Workers Online</span>
            <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
              {metrics?.workerCount ?? 1}
            </span>
          </div>
          <div className="p-3 bg-gray-50 dark:bg-slate-800/70 rounded-xl">
            <span className="text-gray-500 dark:text-gray-400 block mb-1">Failed Jobs</span>
            <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
              {metrics?.counts.failed ?? 0}
            </span>
          </div>
          <div className="p-3 bg-gray-50 dark:bg-slate-800/70 rounded-xl">
            <span className="text-gray-500 dark:text-gray-400 block mb-1">Total Jobs Recorded</span>
            <span className="font-mono font-semibold text-gray-900 dark:text-gray-100">
              {metrics?.counts.total ?? 0}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
