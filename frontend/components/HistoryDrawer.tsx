"use client";

import { useEffect, useState, useMemo } from "react";
import {
  getUserRuns,
  getUserReports,
  deleteRun,
  deleteReport,
  type ResearchRunDoc,
  type SavedReportDoc,
} from "@/lib/firestore";
import { useAuth } from "@/lib/auth-context";

interface HistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: "history" | "reports";
  onSelectReport: (report: SavedReportDoc) => void;
  onRerunQuery: (query: string) => void;
}

function formatDate(ts: unknown): string {
  if (!ts) return "Recently";
  let d: Date;
  if (typeof ts === "object" && ts !== null) {
    const obj = ts as Record<string, unknown>;
    if (typeof obj.toMillis === "function") d = new Date((obj.toMillis as () => number)());
    else if (typeof obj.toDate === "function") d = (obj.toDate as () => Date)();
    else if (typeof obj.seconds === "number") d = new Date(obj.seconds * 1000);
    else d = new Date();
  } else if (ts instanceof Date) {
    d = ts;
  } else if (typeof ts === "number") {
    d = new Date(ts);
  } else {
    return "Recently";
  }

  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  complete: { label: "Complete", cls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20" },
  planning: { label: "Planning", cls: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20" },
  researching: { label: "Researching", cls: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20" },
  validating: { label: "Validating", cls: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20" },
  deciding: { label: "Deciding", cls: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20" },
  synthesizing: { label: "Synthesizing", cls: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20" },
  error: { label: "Failed", cls: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20" },
};

export function HistoryDrawer({
  isOpen,
  onClose,
  initialTab = "history",
  onSelectReport,
  onRerunQuery,
}: HistoryDrawerProps) {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<"history" | "reports">(initialTab);
  const [runs, setRuns] = useState<ResearchRunDoc[]>([]);
  const [reports, setReports] = useState<SavedReportDoc[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Fetch when opened
  useEffect(() => {
    if (!isOpen || !user) return;
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, user]);

  async function loadData() {
    if (!user) return;
    setLoading(true);
    try {
      const [runsData, reportsData] = await Promise.all([
        getUserRuns(user.uid).catch((err) => {
          console.error("getUserRuns error:", err);
          return [];
        }),
        getUserReports(user.uid).catch((err) => {
          console.error("getUserReports error:", err);
          return [];
        }),
      ]);
      setRuns(runsData);
      setReports(reportsData);
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteRun(runId: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm("Delete this research run from history?")) return;
    setDeletingId(runId);
    try {
      await deleteRun(runId);
      setRuns((prev) => prev.filter((r) => r.id !== runId));
    } catch (err) {
      console.error("deleteRun failed", err);
    } finally {
      setDeletingId(null);
    }
  }

  async function handleDeleteReport(reportId: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm("Delete this saved report permanently?")) return;
    setDeletingId(reportId);
    try {
      await deleteReport(reportId);
      setReports((prev) => prev.filter((r) => r.id !== reportId));
    } catch (err) {
      console.error("deleteReport failed", err);
    } finally {
      setDeletingId(null);
    }
  }

  const filteredRuns = useMemo(() => {
    if (!search.trim()) return runs;
    const term = search.toLowerCase();
    return runs.filter((r) => r.query?.toLowerCase().includes(term));
  }, [runs, search]);

  const filteredReports = useMemo(() => {
    if (!search.trim()) return reports;
    const term = search.toLowerCase();
    return reports.filter(
      (r) =>
        r.title?.toLowerCase().includes(term) ||
        r.executive_summary?.toLowerCase().includes(term)
    );
  }, [reports, search]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer panel */}
      <div className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-line bg-surface shadow-2xl transition-transform animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand">
              <ArchiveIcon />
            </div>
            <div>
              <h2 className="font-serif text-[18px] font-normal tracking-tight text-ink">Archive & Activity</h2>
              <p className="text-xs text-muted">Your past research queries and generated reports</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={loadData}
              disabled={loading}
              title="Refresh"
              className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-ink transition disabled:opacity-50"
            >
              <RefreshIcon className={loading ? "animate-spin" : ""} />
            </button>
            <button
              onClick={onClose}
              title="Close"
              className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-ink transition"
            >
              <CloseIcon />
            </button>
          </div>
        </div>

        {/* Tab Selector & Search Bar */}
        <div className="border-b border-line px-6 py-3 space-y-3 bg-canvas/40">
          <div className="flex rounded-lg bg-surface-2 p-1 text-xs font-medium">
            <button
              onClick={() => setActiveTab("history")}
              className={`flex-1 flex items-center justify-center gap-2 rounded-md py-1.5 transition ${
                activeTab === "history"
                  ? "bg-surface text-ink font-semibold shadow-sm"
                  : "text-muted hover:text-ink"
              }`}
            >
              <ClockIcon />
              Research History
              <span className="rounded-full bg-line/60 px-1.5 py-0.2 text-[11px]">
                {runs.length}
              </span>
            </button>
            <button
              onClick={() => setActiveTab("reports")}
              className={`flex-1 flex items-center justify-center gap-2 rounded-md py-1.5 transition ${
                activeTab === "reports"
                  ? "bg-surface text-ink font-semibold shadow-sm"
                  : "text-muted hover:text-ink"
              }`}
            >
              <FileIcon />
              Saved Reports
              <span className="rounded-full bg-line/60 px-1.5 py-0.2 text-[11px]">
                {reports.length}
              </span>
            </button>
          </div>

          <div className="relative">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={activeTab === "history" ? "Filter by search query..." : "Search report titles & summaries..."}
              className="w-full rounded-lg border border-line bg-surface px-3 py-1.5 pl-8 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-none"
            />
            <span className="absolute left-2.5 top-2 text-muted">
              <SearchIconSmall />
            </span>
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-2 top-2 text-muted hover:text-ink text-xs"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Content list */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {loading && (
            <div className="flex h-48 flex-col items-center justify-center gap-2 text-muted">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand border-t-transparent" />
              <p className="text-xs">Loading records from Firestore…</p>
            </div>
          )}

          {!loading && activeTab === "history" && (
            <div className="space-y-3">
              {filteredRuns.length === 0 ? (
                <div className="flex h-48 flex-col items-center justify-center text-center text-muted">
                  <p className="text-sm font-medium text-ink">No research history found</p>
                  <p className="mt-1 text-xs text-muted">
                    {search ? "No queries match your search filter." : "Run your first market intelligence query to see it here."}
                  </p>
                </div>
              ) : (
                filteredRuns.map((r) => {
                  const badge = STATUS_BADGE[r.status] || {
                    label: r.status,
                    cls: "bg-surface-2 text-muted border-line",
                  };
                  const matchedReport = reports.find((rep) => rep.run_id === r.id);

                  return (
                    <div
                      key={r.id}
                      className="group relative rounded-xl border border-line bg-surface p-4 transition hover:border-brand/40 hover:shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-ink line-clamp-2">
                            {r.query}
                          </p>
                          <div className="mt-2 flex items-center gap-2 text-xs text-muted">
                            <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${badge.cls}`}>
                              {badge.label}
                            </span>
                            <span>•</span>
                            <span>{formatDate(r.created_at)}</span>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-1 shrink-0">
                          {matchedReport && (
                            <button
                              onClick={() => {
                                onSelectReport(matchedReport);
                                onClose();
                              }}
                              className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand hover:bg-brand/15 transition"
                            >
                              View Report
                            </button>
                          )}
                          <button
                            onClick={() => {
                              onRerunQuery(r.query);
                              onClose();
                            }}
                            title="Rerun this research query"
                            className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-brand transition"
                          >
                            <PlayIcon />
                          </button>
                          <button
                            onClick={(e) => handleDeleteRun(r.id, e)}
                            disabled={deletingId === r.id}
                            title="Delete run record"
                            className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-danger transition disabled:opacity-50"
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {!loading && activeTab === "reports" && (
            <div className="space-y-3">
              {filteredReports.length === 0 ? (
                <div className="flex h-48 flex-col items-center justify-center text-center text-muted">
                  <p className="text-sm font-medium text-ink">No saved reports found</p>
                  <p className="mt-1 text-xs text-muted">
                    {search ? "No reports match your search query." : "Complete a research run to automatically generate and save intelligence reports."}
                  </p>
                </div>
              ) : (
                filteredReports.map((rep) => {
                  const sourcesCount = rep.sources?.length ?? 0;
                  const changesCount = rep.key_changes?.length ?? 0;

                  return (
                    <div
                      key={rep.id}
                      onClick={() => {
                        onSelectReport(rep);
                        onClose();
                      }}
                      className="group cursor-pointer rounded-xl border border-line bg-surface p-4 transition hover:border-brand/40 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <h3 className="text-sm font-semibold text-ink line-clamp-1 group-hover:text-brand transition">
                            {rep.title || "Untitled Intelligence Report"}
                          </h3>
                          <p className="mt-1 text-xs text-muted line-clamp-2 leading-relaxed">
                            {rep.executive_summary || "No executive summary provided."}
                          </p>
                        </div>
                        <button
                          onClick={(e) => handleDeleteReport(rep.id, e)}
                          disabled={deletingId === rep.id}
                          title="Delete report"
                          className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-danger transition shrink-0 disabled:opacity-50"
                        >
                          <TrashIcon />
                        </button>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-line/60 pt-2.5 text-xs text-muted">
                        <div className="flex items-center gap-3">
                          <span className="flex items-center gap-1">
                            <LinkIcon /> {sourcesCount} source{sourcesCount === 1 ? "" : "s"}
                          </span>
                          {changesCount > 0 && (
                            <span className="flex items-center gap-1 text-brand font-medium">
                              <SparkleIcon /> {changesCount} change{changesCount === 1 ? "" : "s"}
                            </span>
                          )}
                        </div>
                        <span>{formatDate(rep.created_at)}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-line bg-canvas/30 px-6 py-3 text-xs text-muted flex items-center justify-between">
          <span>Synced with Firebase Firestore</span>
          <button
            onClick={onClose}
            className="rounded-lg border border-line bg-surface px-3 py-1 font-medium text-ink hover:bg-surface-2 transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

/* --- Inline SVGs --- */
function ArchiveIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="5" x="2" y="3" rx="1" />
      <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8" />
      <path d="M10 12h4" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function FileIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </svg>
  );
}

function SearchIconSmall() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function RefreshIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 2v6h-6" />
      <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
      <path d="M3 22v-6h6" />
      <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="5 3 19 12 5 21 5 3" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

function SparkleIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
    </svg>
  );
}
