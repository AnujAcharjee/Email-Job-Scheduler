"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search, Filter, RefreshCw, Mail, Inbox } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Sidebar, type ActiveTab } from "../components/Sidebar";
import { EmailRow } from "../components/EmailRow";
import { EmailDetailModal } from "../components/EmailDetailModal";
import { ComposeModal } from "../components/ComposeModal";
import { QueueMonitorView } from "../components/QueueMonitorView";
import { SlackSettingsView } from "../components/SlackSettingsView";
import { TemplatesView } from "../components/TemplatesView";
import { api, type EmailRecord, type EmailStats } from "../lib/api";

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [activeTab, setActiveTab] = useState<ActiveTab>("scheduled");
  const [emails, setEmails] = useState<EmailRecord[]>([]);
  const [stats, setStats] = useState<EmailStats | null>(null);
  const [loadingEmails, setLoadingEmails] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEmail, setSelectedEmail] = useState<EmailRecord | null>(null);
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<{ subject: string; body: string } | null>(null);
  const [searchSource, setSearchSource] = useState<string | null>(null);

  // Auth guard: redirect to /login if unauthenticated
  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    }
  }, [user, authLoading, router]);

  // Load email stats for the sidebar badges
  const loadStats = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.getEmailStats();
      if (res.success) {
        setStats(res.stats);
      }
    } catch (err) {
      console.error(err);
    }
  }, [user]);

  // Load emails based on current tab and search query
  const loadEmails = useCallback(async () => {
    if (!user) return;
    setLoadingEmails(true);
    setSelectedEmail(null);

    try {
      if (searchQuery.trim().length > 0) {
        // Query Elasticsearch / Postgres search endpoint
        const res = await api.searchEmails(searchQuery.trim());
        if (res.success) {
          setEmails(res.data);
          setSearchSource(res.source || null);
        }
      } else {
        setSearchSource(null);
        const status =
          activeTab === "scheduled" ? "SCHEDULED" : activeTab === "sent" ? "SENT" : undefined;

        if (status) {
          const res = await api.getEmails({ status, limit: 50 });
          if (res.success) {
            setEmails(res.data);
          }
        }
      }
    } catch (err) {
      console.error(err);
      setEmails([]);
    } finally {
      setLoadingEmails(false);
    }
  }, [user, activeTab, searchQuery]);

  useEffect(() => {
    if (user) {
      loadStats();
      loadEmails();
    }
  }, [user, activeTab, loadStats, loadEmails]);

  // Auto-refresh periodically
  useEffect(() => {
    const interval = setInterval(() => {
      loadStats();
    }, 10000);
    return () => clearInterval(interval);
  }, [loadStats]);

  if (authLoading || (!user && typeof window !== "undefined")) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex items-center space-x-2 text-xs text-gray-500">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
          <span>Loading session...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-white overflow-hidden font-sans">
      {/* Sidebar - Exact match to Figma design */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          setSearchQuery("");
          setSelectedEmail(null);
        }}
        onOpenCompose={() => {
          setSelectedTemplate(null);
          setIsComposeOpen(true);
        }}
        stats={stats}
      />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 bg-white">
        {/* If viewing single email details (Screenshot 2) */}
        {selectedEmail ? (
          <EmailDetailModal
            email={selectedEmail}
            onBack={() => setSelectedEmail(null)}
          />
        ) : activeTab === "templates" ? (
          <TemplatesView
            onUseTemplate={(tpl) => {
              setSelectedTemplate({ subject: tpl.subject, body: tpl.body });
              setIsComposeOpen(true);
            }}
          />
        ) : activeTab === "queue" ? (
          <QueueMonitorView />
        ) : activeTab === "slack" ? (
          <SlackSettingsView />
        ) : (
          /* Scheduled or Sent Emails List View (Screenshots 3 & 4) */
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Top Search & Actions Bar */}
            <div className="px-8 py-4 border-b border-gray-100 flex items-center justify-between gap-4">
              {/* Search Bar - Pill styled */}
              <div className="relative flex-1 max-w-xl">
                <Search className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search emails by subject, recipient, body..."
                  className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-100 rounded-full text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:bg-white focus:ring-1 focus:ring-emerald-500 transition"
                />
              </div>

              {/* Action Icons */}
              <div className="flex items-center space-x-2">
                {searchSource && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                    Source: {searchSource}
                  </span>
                )}
                <button
                  className="p-2 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition"
                  title="Filter"
                >
                  <Filter className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    loadStats();
                    loadEmails();
                  }}
                  className="p-2 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition"
                  title="Refresh"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${loadingEmails ? "animate-spin" : ""}`}
                  />
                </button>
              </div>
            </div>

            {/* Email Rows List */}
            <div className="flex-1 overflow-y-auto">
              {loadingEmails ? (
                <div className="p-8 space-y-4">
                  {[...Array(5)].map((_, i) => (
                    <div
                      key={i}
                      className="h-10 bg-gray-50 rounded-xl animate-pulse"
                    />
                  ))}
                </div>
              ) : emails.length > 0 ? (
                <div>
                  {emails.map((email) => (
                    <EmailRow
                      key={email.id}
                      email={email}
                      onClick={() => setSelectedEmail(email)}
                    />
                  ))}
                </div>
              ) : (
                /* Empty State */
                <div className="h-full flex flex-col items-center justify-center p-8 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-gray-50 border border-gray-100 flex items-center justify-center text-gray-400 mb-3 shadow-xs">
                    <Inbox className="w-6 h-6 stroke-[1.5]" />
                  </div>
                  <h3 className="text-sm font-semibold text-gray-800">
                    {searchQuery
                      ? "No matching emails found"
                      : activeTab === "scheduled"
                      ? "No scheduled emails"
                      : "No sent emails yet"}
                  </h3>
                  <p className="text-xs text-gray-400 mt-1 max-w-sm">
                    {searchQuery
                      ? "Try searching for a different keyword or recipient."
                      : "Click the Compose button to schedule and dispatch your first email campaign."}
                  </p>
                  {!searchQuery && (
                    <button
                      onClick={() => setIsComposeOpen(true)}
                      className="mt-4 px-4 py-2 rounded-full text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition shadow-xs"
                    >
                      Compose Email
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Compose & Schedule Modal - Exact match to Figma Screenshots 1 & 5 */}
      <ComposeModal
        isOpen={isComposeOpen}
        initialTemplate={selectedTemplate}
        onClose={() => {
          setIsComposeOpen(false);
          setSelectedTemplate(null);
        }}
        onSuccess={() => {
          loadStats();
          loadEmails();
          setSelectedTemplate(null);
        }}
      />
    </div>
  );
}
