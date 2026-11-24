"use client";

import React, { useState } from "react";
import {
  Clock,
  Send,
  Plus,
  FileText,
  Activity,
  MessageSquare,
  ChevronDown,
  LogOut,
  Sun,
  Moon,
  MailCheck,
} from "lucide-react";
import { Button } from "@repo/ui";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import type { EmailStats } from "../lib/api";

export type ActiveTab = "scheduled" | "sent" | "templates" | "senders" | "queue" | "slack";

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenCompose: () => void;
  stats: EmailStats | null;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  onOpenCompose,
  stats,
}: SidebarProps) {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

  return (
    <aside className="w-64 border-r border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col h-screen select-none sticky top-0 transition-colors">
      {/* Brand Logo */}
      <div className="p-6 pb-4">
        <h1 className="text-2xl font-black tracking-tight text-gray-900 dark:text-white font-mono">
          ONB
        </h1>
      </div>

      {/* User Profile Pill */}
      <div className="px-5 mb-4 relative">
        <button
          onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
          className="w-full flex items-center justify-between p-2 rounded-xl bg-gray-50/80 dark:bg-slate-800/80 hover:bg-gray-100 dark:hover:bg-slate-800 transition border border-gray-100 dark:border-slate-700/60 text-left cursor-pointer"
        >
          <div className="flex items-center space-x-2.5 overflow-hidden">
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name || "User"}
                className="w-8 h-8 rounded-full object-cover shrink-0 border border-gray-200 dark:border-slate-700"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 flex items-center justify-center font-bold text-xs shrink-0">
                {user?.name?.[0]?.toUpperCase() || "U"}
              </div>
            )}
            <div className="truncate">
              <p className="text-xs font-semibold text-gray-900 dark:text-gray-100 truncate">
                {user?.name || "Oliver Brown"}
              </p>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                {user?.email || "oliver.brown@domain.io"}
              </p>
            </div>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0 ml-1" />
        </button>

        {/* Dropdown Menu */}
        {profileDropdownOpen && (
          <div className="absolute left-5 right-5 top-full mt-1.5 bg-white dark:bg-slate-900 rounded-xl shadow-lg border border-gray-100 dark:border-slate-800 py-1.5 z-50">
            <div className="px-3 py-1.5 border-b border-gray-100 dark:border-slate-800">
              <p className="text-xs font-medium text-gray-900 dark:text-gray-100">{user?.name}</p>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">{user?.email}</p>
            </div>

            {/* Toggle Theme / Dark Mode */}
            <button
              onClick={() => {
                toggleTheme();
              }}
              className="w-full flex items-center justify-between px-3 py-2 text-xs text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-800/80 transition cursor-pointer"
            >
              <div className="flex items-center space-x-2">
                {isDark ? (
                  <Moon className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                )}
                <span>Dark mode</span>
              </div>
              {/* Toggle Switch */}
              <div
                className={`w-7 h-4 flex items-center rounded-full p-0.5 transition-colors ${
                  isDark ? "bg-emerald-500" : "bg-gray-200 dark:bg-slate-700"
                }`}
              >
                <div
                  className={`bg-white w-3 h-3 rounded-full shadow-sm transform transition-transform ${
                    isDark ? "translate-x-3" : "translate-x-0"
                  }`}
                />
              </div>
            </button>

            {/* Logout */}
            <button
              onClick={() => {
                setProfileDropdownOpen(false);
                logout();
              }}
              className="w-full flex items-center space-x-2 px-3 py-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              <span>Sign out</span>
            </button>
          </div>
        )}
      </div>

      {/* Compose Button */}
      <div className="px-5 mb-6">
        <Button
          variant="outline"
          pill
          onClick={onOpenCompose}
          className="w-full py-2.5 px-4 text-emerald-700 dark:text-emerald-400 font-medium text-sm flex items-center justify-center space-x-2 border-emerald-500 dark:border-emerald-500/80 hover:bg-emerald-50/80 dark:hover:bg-emerald-950/30 active:bg-emerald-100 shadow-sm"
          icon={<Plus className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
        >
          Compose
        </Button>
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 px-4 space-y-6 overflow-y-auto">
        {/* Core Navigation */}
        <div>
          <p className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider px-3 mb-2">
            CORE
          </p>
          <nav className="space-y-1">
            <button
              onClick={() => onSelectTab("scheduled")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab === "scheduled"
                  ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-300 font-semibold"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              <div className="flex items-center space-x-2.5">
                <Clock
                  className={`w-4 h-4 ${
                    activeTab === "scheduled" ? "text-emerald-600 dark:text-emerald-400" : "text-gray-400 dark:text-gray-500"
                  }`}
                />
                <span>Scheduled</span>
              </div>
              <span className="text-[11px] text-gray-500 dark:text-gray-400 font-normal">
                {(stats?.SCHEDULED ?? 0) +
                  (stats?.RATE_LIMITED ?? 0) +
                  (stats?.PENDING ?? 0) +
                  (stats?.PROCESSING ?? 0)}
              </span>
            </button>

            <button
              onClick={() => onSelectTab("sent")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab === "sent"
                  ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-300 font-semibold"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              <div className="flex items-center space-x-2.5">
                <Send
                  className={`w-4 h-4 ${
                    activeTab === "sent" ? "text-emerald-600 dark:text-emerald-400" : "text-gray-400 dark:text-gray-500"
                  }`}
                />
                <span>Sent</span>
              </div>
              <span className="text-[11px] text-gray-500 dark:text-gray-400 font-normal">
                {stats?.SENT ?? 0}
              </span>
            </button>

            <button
              onClick={() => onSelectTab("templates")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab === "templates"
                  ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-300 font-semibold"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              <div className="flex items-center space-x-2.5">
                <FileText
                  className={`w-4 h-4 ${
                    activeTab === "templates" ? "text-emerald-600 dark:text-emerald-400" : "text-gray-400 dark:text-gray-500"
                  }`}
                />
                <span>Templates</span>
              </div>
            </button>

            <button
              onClick={() => onSelectTab("senders")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab === "senders"
                  ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-300 font-semibold"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              <div className="flex items-center space-x-2.5">
                <MailCheck
                  className={`w-4 h-4 ${
                    activeTab === "senders" ? "text-emerald-600 dark:text-emerald-400" : "text-gray-400 dark:text-gray-500"
                  }`}
                />
                <span>Senders</span>
              </div>
            </button>

            <button
              onClick={() => onSelectTab("slack")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab === "slack"
                  ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-300 font-semibold"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              <div className="flex items-center space-x-2.5">
                <MessageSquare
                  className={`w-4 h-4 ${
                    activeTab === "slack" ? "text-emerald-600 dark:text-emerald-400" : "text-gray-400 dark:text-gray-500"
                  }`}
                />
                <span>Slack Alerts</span>
              </div>
            </button>
          </nav>
        </div>

        {/* Management Navigation */}
        <div>
          <p className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider px-3 mb-2">
            MANAGEMENT
          </p>
          <nav className="space-y-1">
            <button
              onClick={() => onSelectTab("queue")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab === "queue"
                  ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-300 font-semibold"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              <div className="flex items-center space-x-2.5">
                <Activity
                  className={`w-4 h-4 ${
                    activeTab === "queue" ? "text-emerald-600 dark:text-emerald-400" : "text-gray-400 dark:text-gray-500"
                  }`}
                />
                <span>Queue Monitor</span>
              </div>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            </button>
          </nav>
        </div>
      </div>
    </aside>
  );
}
