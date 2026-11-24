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
  User as UserIcon,
} from "lucide-react";
import { Button } from "@repo/ui";
import { useAuth } from "../context/AuthContext";
import type { EmailStats } from "../lib/api";

export type ActiveTab = "scheduled" | "sent" | "templates" | "queue" | "slack";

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
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

  return (
    <aside className="w-64 border-r border-gray-100 bg-white flex flex-col h-screen select-none sticky top-0">
      {/* Brand Logo */}
      <div className="p-6 pb-4">
        <h1 className="text-2xl font-black tracking-tight text-gray-900 font-mono">
          ONB
        </h1>
      </div>

      {/* User Profile Pill */}
      <div className="px-5 mb-4 relative">
        <button
          onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
          className="w-full flex items-center justify-between p-2 rounded-xl bg-gray-50/80 hover:bg-gray-100 transition border border-gray-100 text-left"
        >
          <div className="flex items-center space-x-2.5 overflow-hidden">
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name || "User"}
                className="w-8 h-8 rounded-full object-cover shrink-0 border border-gray-200"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs shrink-0">
                {user?.name?.[0]?.toUpperCase() || "U"}
              </div>
            )}
            <div className="truncate">
              <p className="text-xs font-semibold text-gray-900 truncate">
                {user?.name || "Oliver Brown"}
              </p>
              <p className="text-[11px] text-gray-500 truncate">
                {user?.email || "oliver.brown@domain.io"}
              </p>
            </div>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0 ml-1" />
        </button>

        {/* Dropdown Menu */}
        {profileDropdownOpen && (
          <div className="absolute left-5 right-5 top-full mt-1.5 bg-white rounded-xl shadow-lg border border-gray-100 py-1.5 z-50">
            <div className="px-3 py-1.5 border-b border-gray-100">
              <p className="text-xs font-medium text-gray-900">{user?.name}</p>
              <p className="text-[11px] text-gray-500">{user?.email}</p>
            </div>
            <button
              onClick={() => {
                setProfileDropdownOpen(false);
                onSelectTab("slack");
              }}
              className="w-full flex items-center space-x-2 px-3 py-2 text-xs text-gray-700 hover:bg-gray-50 transition"
            >
              <MessageSquare className="w-3.5 h-3.5 text-gray-500" />
              <span>Slack Alerts Config</span>
            </button>
            <button
              onClick={() => {
                setProfileDropdownOpen(false);
                logout();
              }}
              className="w-full flex items-center space-x-2 px-3 py-2 text-xs text-rose-600 hover:bg-rose-50 transition"
            >
              <LogOut className="w-3.5 h-3.5 text-rose-600" />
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
          className="w-full py-2.5 px-4 text-emerald-700 font-medium text-sm flex items-center justify-center space-x-2 border-emerald-500 hover:bg-emerald-50/80 active:bg-emerald-100 shadow-sm"
          icon={<Plus className="w-4 h-4 text-emerald-600" />}
        >
          Compose
        </Button>
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 px-4 space-y-6 overflow-y-auto">
        {/* Core Navigation */}
        <div>
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider px-3 mb-2">
            CORE
          </p>
          <nav className="space-y-1">
            <button
              onClick={() => onSelectTab("scheduled")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition ${
                activeTab === "scheduled"
                  ? "bg-emerald-50 text-emerald-900 font-semibold"
                  : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
              }`}
            >
              <div className="flex items-center space-x-2.5">
                <Clock
                  className={`w-4 h-4 ${
                    activeTab === "scheduled" ? "text-emerald-600" : "text-gray-400"
                  }`}
                />
                <span>Scheduled</span>
              </div>
              <span className="text-[11px] text-gray-500 font-normal">
                {stats?.SCHEDULED ?? 0}
              </span>
            </button>

            <button
              onClick={() => onSelectTab("sent")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition ${
                activeTab === "sent"
                  ? "bg-emerald-50 text-emerald-900 font-semibold"
                  : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
              }`}
            >
              <div className="flex items-center space-x-2.5">
                <Send
                  className={`w-4 h-4 ${
                    activeTab === "sent" ? "text-emerald-600" : "text-gray-400"
                  }`}
                />
                <span>Sent</span>
              </div>
              <span className="text-[11px] text-gray-500 font-normal">
                {stats?.SENT ?? 0}
              </span>
            </button>
          </nav>
        </div>

        {/* Extra Pages (Maintained in same design) */}
        <div>
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider px-3 mb-2">
            MANAGEMENT
          </p>
          <nav className="space-y-1">
            <button
              onClick={() => onSelectTab("templates")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition ${
                activeTab === "templates"
                  ? "bg-emerald-50 text-emerald-900 font-semibold"
                  : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
              }`}
            >
              <div className="flex items-center space-x-2.5">
                <FileText
                  className={`w-4 h-4 ${
                    activeTab === "templates" ? "text-emerald-600" : "text-gray-400"
                  }`}
                />
                <span>Templates</span>
              </div>
            </button>

            <button
              onClick={() => onSelectTab("queue")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition ${
                activeTab === "queue"
                  ? "bg-emerald-50 text-emerald-900 font-semibold"
                  : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
              }`}
            >
              <div className="flex items-center space-x-2.5">
                <Activity
                  className={`w-4 h-4 ${
                    activeTab === "queue" ? "text-emerald-600" : "text-gray-400"
                  }`}
                />
                <span>Queue Monitor</span>
              </div>
            </button>

            <button
              onClick={() => onSelectTab("slack")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition ${
                activeTab === "slack"
                  ? "bg-emerald-50 text-emerald-900 font-semibold"
                  : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
              }`}
            >
              <div className="flex items-center space-x-2.5">
                <MessageSquare
                  className={`w-4 h-4 ${
                    activeTab === "slack" ? "text-emerald-600" : "text-gray-400"
                  }`}
                />
                <span>Slack Alerts</span>
              </div>
            </button>
          </nav>
        </div>
      </div>

      {/* Footer System Status */}
      <div className="p-4 border-t border-gray-100 text-[11px] text-gray-400 flex items-center justify-between">
        <span>BullMQ + Redis</span>
        <span className="flex items-center text-emerald-600">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5 animate-pulse" />
          Connected
        </span>
      </div>
    </aside>
  );
}
