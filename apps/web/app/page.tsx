"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Search, Filter, RefreshCw, Mail, Inbox, Check, X, Paperclip, SlidersHorizontal } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Sidebar, type ActiveTab } from "../components/Sidebar";
import { EmailRow } from "../components/EmailRow";
import { EmailDetailModal } from "../components/EmailDetailModal";
import { ComposeModal } from "../components/ComposeModal";
import { QueueMonitorView } from "../components/QueueMonitorView";
import { SlackSettingsView } from "../components/SlackSettingsView";
import { TemplatesView } from "../components/TemplatesView";
import { SendersView } from "../components/SendersView";
import { api, type EmailRecord, type EmailStats } from "../lib/api";

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [activeTab, setActiveTab] = useState<ActiveTab>("scheduled");

  // Open requested tab from URL query params (e.g., ?tab=slack after OAuth redirect)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab");
    if (tab === "slack" || tab === "scheduled" || tab === "sent" || tab === "templates" || tab === "senders" || tab === "queue") {
      setActiveTab(tab);
    }
  }, []);
  const [emails, setEmails] = useState<EmailRecord[]>([]);
  const [stats, setStats] = useState<EmailStats | null>(null);
  const [loadingEmails, setLoadingEmails] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEmail, setSelectedEmail] = useState<EmailRecord | null>(null);
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<{
    name?: string;
    subject: string;
    body: string;
    attachments?: { filename: string; url: string; size: number; contentType?: string }[];
  } | null>(null);
  const [searchSource, setSearchSource] = useState<string | null>(null);

  // Filter state for search and email list
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [filterHasAttachments, setFilterHasAttachments] = useState(false);
  const [filterSort, setFilterSort] = useState<"desc" | "asc">("desc");
  const filterRef = useRef<HTMLDivElement>(null);

  const hasActiveFilters = Boolean(
    filterStatus || filterHasAttachments || filterSort !== "desc"
  );

  const resetFilters = () => {
    setFilterStatus("");
    setFilterHasAttachments(false);
    setFilterSort("desc");
  };

  // Close filter popover on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setIsFilterOpen(false);
      }
    }
    if (isFilterOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isFilterOpen]);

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

  // Load emails based on current tab, search query and active filters
  const loadEmails = useCallback(async () => {
    if (!user) return;
    setLoadingEmails(true);
    setSelectedEmail(null);

    try {
      const effectiveStatus =
        filterStatus === "ALL"
          ? undefined
          : filterStatus
          ? filterStatus
          : activeTab === "scheduled"
          ? "SCHEDULED"
          : activeTab === "sent"
          ? "SENT"
          : undefined;

      if (searchQuery.trim().length > 0) {
        // Query Elasticsearch / Postgres search endpoint with filters
        const res = await api.searchEmails(searchQuery.trim(), {
          status: effectiveStatus,
          hasAttachments: filterHasAttachments || undefined,
          sort: filterSort,
        });
        if (res.success) {
          setEmails(res.data);
          setSearchSource(res.source || null);
        }
      } else {
        setSearchSource(null);
        const res = await api.getEmails({
          status: effectiveStatus,
          hasAttachments: filterHasAttachments || undefined,
          sort: filterSort,
          limit: 50,
        });
        if (res.success) {
          setEmails(res.data);
        }
      }
    } catch (err) {
      console.error(err);
      setEmails([]);
    } finally {
      setLoadingEmails(false);
    }
  }, [user, activeTab, searchQuery, filterStatus, filterHasAttachments, filterSort]);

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
    <div className="flex h-screen bg-white dark:bg-slate-950 overflow-hidden font-sans text-gray-900 dark:text-gray-100 transition-colors">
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
      <main className="flex-1 flex flex-col min-w-0 bg-white dark:bg-slate-950 transition-colors">
        {/* If viewing single email details (Screenshot 2) */}
        {selectedEmail ? (
          <EmailDetailModal
            email={selectedEmail}
            onBack={() => setSelectedEmail(null)}
          />
        ) : activeTab === "templates" ? (
          <TemplatesView
            onUseTemplate={(tpl) => {
              setSelectedTemplate({
                name: tpl.name,
                subject: tpl.subject,
                body: tpl.body,
                attachments: tpl.attachments || [],
              });
              setIsComposeOpen(true);
            }}
          />
        ) : activeTab === "senders" ? (
          <SendersView />
        ) : activeTab === "queue" ? (
          <QueueMonitorView />
        ) : activeTab === "slack" ? (
          <SlackSettingsView />
        ) : (
          /* Scheduled or Sent Emails List View (Screenshots 3 & 4) */
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Top Search & Actions Bar */}
            <div className="px-8 py-3.5 border-b border-gray-100 dark:border-slate-800/80 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-4">
                {/* Search Bar with Filter & Refresh right next to it */}
                <div className="flex items-center space-x-2 flex-1 max-w-2xl">
                  <div className="relative flex-1 max-w-xl">
                    <Search className="w-4 h-4 text-gray-400 dark:text-gray-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search emails by subject, recipient, body..."
                      className="w-full pl-10 pr-8 py-2 bg-gray-50 dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-full text-xs text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-1 focus:ring-emerald-500 transition"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery("")}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-0.5 cursor-pointer"
                        title="Clear search"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Filter Button & Popover */}
                  <div className="relative" ref={filterRef}>
                    <button
                      onClick={() => setIsFilterOpen(!isFilterOpen)}
                      className={`p-2 rounded-full transition cursor-pointer shrink-0 relative ${
                        hasActiveFilters
                          ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-950/70"
                          : "hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
                      }`}
                      title="Filter options"
                    >
                      <Filter className="w-4 h-4" />
                      {hasActiveFilters && (
                        <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
                      )}
                    </button>

                    {/* Filter Popover Dropdown */}
                    {isFilterOpen && (
                      <div className="absolute left-0 top-full mt-2 w-72 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-gray-100 dark:border-slate-800 p-4 z-50 text-left">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-slate-800">
                          <span className="text-xs font-semibold text-gray-900 dark:text-white flex items-center gap-1.5">
                            <SlidersHorizontal className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" />
                            Filter Emails
                          </span>
                          {hasActiveFilters && (
                            <button
                              onClick={resetFilters}
                              className="text-[11px] text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 font-medium cursor-pointer"
                            >
                              Reset
                            </button>
                          )}
                        </div>

                        {/* Status Filter */}
                        <div className="py-3 border-b border-gray-100 dark:border-slate-800">
                          <label className="text-[11px] font-medium text-gray-500 dark:text-gray-400 block mb-2">
                            Status
                          </label>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              { label: "Default", val: "" },
                              { label: "All", val: "ALL" },
                              { label: "Scheduled", val: "SCHEDULED" },
                              { label: "Sent", val: "SENT" },
                              { label: "Pending", val: "PENDING" },
                              { label: "Failed", val: "FAILED" },
                              { label: "Rate Limited", val: "RATE_LIMITED" },
                            ].map((opt) => (
                              <button
                                key={opt.val}
                                onClick={() => setFilterStatus(opt.val)}
                                className={`px-2.5 py-1 rounded-full text-[11px] transition cursor-pointer font-medium ${
                                  filterStatus === opt.val
                                    ? "bg-emerald-500 text-white shadow-xs"
                                    : "bg-gray-50 dark:bg-slate-800 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-700 border border-gray-100 dark:border-slate-700"
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Attachments Toggle */}
                        <div className="py-3 border-b border-gray-100 dark:border-slate-800">
                          <label
                            onClick={() => setFilterHasAttachments(!filterHasAttachments)}
                            className="flex items-center justify-between cursor-pointer group"
                          >
                            <span className="text-xs text-gray-700 dark:text-gray-300 group-hover:text-gray-900 dark:group-hover:text-white flex items-center gap-1.5">
                              <Paperclip className="w-3.5 h-3.5 text-gray-400" />
                              Only with attachments
                            </span>
                            <div
                              className={`w-4 h-4 rounded border flex items-center justify-center transition ${
                                filterHasAttachments
                                  ? "bg-emerald-500 border-emerald-500 text-white"
                                  : "border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                              }`}
                            >
                              {filterHasAttachments && <Check className="w-3 h-3 stroke-[2.5]" />}
                            </div>
                          </label>
                        </div>

                        {/* Sort Order */}
                        <div className="py-3">
                          <label className="text-[11px] font-medium text-gray-500 dark:text-gray-400 block mb-2">
                            Sort By Date
                          </label>
                          <div className="grid grid-cols-2 gap-1.5 bg-gray-50 dark:bg-slate-800/80 p-1 rounded-xl border border-gray-100 dark:border-slate-700">
                            <button
                              onClick={() => setFilterSort("desc")}
                              className={`py-1 text-center rounded-lg text-xs font-medium transition cursor-pointer ${
                                filterSort === "desc"
                                  ? "bg-white dark:bg-slate-700 text-gray-900 dark:text-white shadow-xs"
                                  : "text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
                              }`}
                            >
                              Newest first
                            </button>
                            <button
                              onClick={() => setFilterSort("asc")}
                              className={`py-1 text-center rounded-lg text-xs font-medium transition cursor-pointer ${
                                filterSort === "asc"
                                  ? "bg-white dark:bg-slate-700 text-gray-900 dark:text-white shadow-xs"
                                  : "text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
                              }`}
                            >
                              Oldest first
                            </button>
                          </div>
                        </div>

                        <div className="pt-2 flex justify-end">
                          <button
                            onClick={() => setIsFilterOpen(false)}
                            className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-xl transition cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => {
                      loadStats();
                      loadEmails();
                    }}
                    className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition cursor-pointer shrink-0"
                    title="Refresh"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${loadingEmails ? "animate-spin" : ""}`}
                    />
                  </button>
                </div>
              </div>

              {/* Active Filter Badges */}
              {hasActiveFilters && (
                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                  <span className="text-[10px] text-gray-400 dark:text-gray-500 font-medium uppercase tracking-wider mr-1">
                    Active Filters:
                  </span>
                  {filterStatus && (
                    <span className="inline-flex items-center gap-1 text-[11px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                      Status:{" "}
                      {
                        {
                          ALL: "All",
                          SCHEDULED: "Scheduled",
                          SENT: "Sent",
                          PENDING: "Pending",
                          FAILED: "Failed",
                          RATE_LIMITED: "Rate Limited",
                        }[filterStatus] || filterStatus
                      }
                      <button
                        onClick={() => setFilterStatus("")}
                        className="hover:text-emerald-900 dark:hover:text-emerald-100 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                  {filterHasAttachments && (
                    <span className="inline-flex items-center gap-1 text-[11px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                      With attachments
                      <button
                        onClick={() => setFilterHasAttachments(false)}
                        className="hover:text-emerald-900 dark:hover:text-emerald-100 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                  {filterSort === "asc" && (
                    <span className="inline-flex items-center gap-1 text-[11px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                      Oldest first
                      <button
                        onClick={() => setFilterSort("desc")}
                        className="hover:text-emerald-900 dark:hover:text-emerald-100 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                  <button
                    onClick={resetFilters}
                    className="text-[11px] text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 ml-1 underline cursor-pointer"
                  >
                    Clear all
                  </button>
                </div>
              )}
            </div>

            {/* Email Rows List */}
            <div className="flex-1 overflow-y-auto">
              {loadingEmails ? (
                <div className="p-8 space-y-4">
                  {[...Array(5)].map((_, i) => (
                    <div
                      key={i}
                      className="h-10 bg-gray-50 dark:bg-slate-900 rounded-xl animate-pulse"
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
                  <div className="w-14 h-14 rounded-2xl bg-gray-50 dark:bg-slate-900 border border-gray-100 dark:border-slate-800 flex items-center justify-center text-gray-400 dark:text-gray-500 mb-3 shadow-xs">
                    <Inbox className="w-6 h-6 stroke-[1.5]" />
                  </div>
                  <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                    {searchQuery
                      ? "No matching emails found"
                      : activeTab === "scheduled"
                      ? "No scheduled emails"
                      : "No sent emails yet"}
                  </h3>
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 max-w-sm">
                    {searchQuery
                      ? "Try searching for a different keyword or recipient."
                      : "Click the Compose button to schedule and dispatch your first email campaign."}
                  </p>
                  {!searchQuery && (
                    <button
                      onClick={() => setIsComposeOpen(true)}
                      className="mt-4 px-4 py-2 rounded-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition shadow-xs cursor-pointer"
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
        onManageSenders={() => {
          setIsComposeOpen(false);
          setActiveTab("senders");
        }}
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
