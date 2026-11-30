"use client";

import { useEffect, useState, useId } from "react";
import { useAuth } from "@/lib/auth-context";
import {
  getUserRuns,
  getUserReports,
  clearAllUserRuns,
  getUserPreferences,
  updateUserPreferences,
  type UserPreferences,
  type ResearchRunDoc,
  type SavedReportDoc,
} from "@/lib/firestore";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPreferencesChange?: (prefs: UserPreferences) => void;
}

type TabKey = "model" | "decision" | "account" | "data";

export function SettingsModal({ isOpen, onClose, onPreferencesChange }: SettingsModalProps) {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>("model");
  const [copiedUid, setCopiedUid] = useState(false);
  const [savedBadge, setSavedBadge] = useState(false);
  const titleId = useId();

  // Metrics
  const [runCount, setRunCount] = useState<number | null>(null);
  const [reportCount, setReportCount] = useState<number | null>(null);
  const [clearing, setClearing] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // User Preferences State (initialized lazily from localStorage)
  const [defaultMode, setDefaultMode] = useState<"deep" | "search" | "company" | "market">(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("mi_pref_mode");
      if (saved === "deep" || saved === "search" || saved === "company" || saved === "market") return saved;
    }
    return "deep";
  });
  const [modelChoice, setModelChoice] = useState<"gemini-1.5-flash" | "gemini-1.5-pro">(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("mi_pref_model");
      if (saved === "gemini-1.5-flash" || saved === "gemini-1.5-pro") return saved;
    }
    return "gemini-1.5-flash";
  });
  const [temperature, setTemperature] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("mi_pref_temp");
      if (saved) return Number(saved);
    }
    return 0.2;
  });
  const [maxSources, setMaxSources] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("mi_pref_sources");
      if (saved) return Number(saved);
    }
    return 8;
  });
  const [mosaicEnabled, setMosaicEnabled] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("mi_pref_mosaic");
      if (saved !== null) return saved === "true";
    }
    return true;
  });
  const [contradictionDetection, setContradictionDetection] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("mi_pref_contradict");
      if (saved !== null) return saved === "true";
    }
    return true;
  });
  const [minImpactScore, setMinImpactScore] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("mi_pref_impact");
      if (saved) return Number(saved);
    }
    return 15;
  });
  const [atomicExtraction, setAtomicExtraction] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("mi_pref_atomic");
      if (saved !== null) return saved === "true";
    }
    return true;
  });

  // Sync preferences and metrics from Firestore
  useEffect(() => {
    if (!isOpen || !user?.uid) return;

    getUserPreferences(user.uid)
      .then((prefs) => {
        if (!prefs) return;
        if (prefs.default_mode) setDefaultMode(prefs.default_mode);
        if (prefs.model_choice) setModelChoice(prefs.model_choice);
        if (typeof prefs.temperature === "number") setTemperature(prefs.temperature);
        if (typeof prefs.max_sources === "number") setMaxSources(prefs.max_sources);
        if (typeof prefs.mosaic_enabled === "boolean") setMosaicEnabled(prefs.mosaic_enabled);
        if (typeof prefs.contradiction_detection === "boolean") setContradictionDetection(prefs.contradiction_detection);
        if (typeof prefs.min_impact_score === "number") setMinImpactScore(prefs.min_impact_score);
        if (typeof prefs.atomic_extraction === "boolean") setAtomicExtraction(prefs.atomic_extraction);
      })
      .catch(() => {});

    getUserRuns(user.uid)
      .then((runs) => setRunCount(runs.length))
      .catch(() => {});

    getUserReports(user.uid)
      .then((reps) => setReportCount(reps.length))
      .catch(() => {});
  }, [isOpen, user?.uid]);

  // Handle ESC key to close
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Save changes to localStorage and Firestore
  function persist(updates: Partial<UserPreferences>) {
    setSavedBadge(true);
    setTimeout(() => setSavedBadge(false), 2000);

    if (typeof window !== "undefined") {
      if (updates.default_mode) localStorage.setItem("mi_pref_mode", updates.default_mode);
      if (updates.model_choice) localStorage.setItem("mi_pref_model", updates.model_choice);
      if (typeof updates.temperature === "number") localStorage.setItem("mi_pref_temp", String(updates.temperature));
      if (typeof updates.max_sources === "number") localStorage.setItem("mi_pref_sources", String(updates.max_sources));
      if (typeof updates.mosaic_enabled === "boolean") localStorage.setItem("mi_pref_mosaic", String(updates.mosaic_enabled));
      if (typeof updates.contradiction_detection === "boolean") localStorage.setItem("mi_pref_contradict", String(updates.contradiction_detection));
      if (typeof updates.min_impact_score === "number") localStorage.setItem("mi_pref_impact", String(updates.min_impact_score));
      if (typeof updates.atomic_extraction === "boolean") localStorage.setItem("mi_pref_atomic", String(updates.atomic_extraction));
    }

    if (user?.uid) {
      updateUserPreferences(user.uid, updates).catch(() => {});
    }

    onPreferencesChange?.({
      default_mode: defaultMode,
      model_choice: modelChoice,
      temperature,
      max_sources: maxSources,
      mosaic_enabled: mosaicEnabled,
      contradiction_detection: contradictionDetection,
      min_impact_score: minImpactScore,
      atomic_extraction: atomicExtraction,
      ...updates,
    });
  }

  // Export JSON Archive
  async function handleExportJson() {
    if (!user?.uid) return;
    const [runs, reports] = await Promise.all([
      getUserRuns(user.uid).catch(() => [] as ResearchRunDoc[]),
      getUserReports(user.uid).catch(() => [] as SavedReportDoc[]),
    ]);

    const data = {
      export_date: new Date().toISOString(),
      user: {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
      },
      runs,
      reports,
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `market_intelligence_archive_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Export Reports as Markdown
  async function handleExportMarkdown() {
    if (!user?.uid) return;
    const reports = await getUserReports(user.uid).catch(() => [] as SavedReportDoc[]);
    if (reports.length === 0) {
      alert("No saved reports found to export.");
      return;
    }

    let md = `# Market Intelligence Research Dossiers Archive\n\nGenerated for: ${user.email ?? "User"}\nExport Date: ${new Date().toLocaleString()}\nTotal Reports: ${reports.length}\n\n---\n\n`;

    reports.forEach((r, idx) => {
      md += `## ${idx + 1}. ${r.title}\n\n`;
      md += `**Mode:** \`${r.mode ?? "deep"}\` | **ID:** \`${r.id}\`\n\n`;
      md += `### Executive Summary\n\n${r.executive_summary}\n\n`;
      if (r.recommended_actions?.length) {
        md += `### Recommended Strategic Actions\n\n`;
        r.recommended_actions.forEach((act) => {
          md += `- ${act}\n`;
        });
        md += `\n`;
      }
      if (r.sources?.length) {
        md += `### Primary Ground-Truth Sources\n\n`;
        r.sources.forEach((s) => {
          md += `- [${s.title || s.url}](${s.url})\n`;
        });
        md += `\n`;
      }
      md += `---\n\n`;
    });

    const blob = new Blob([md], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `market_intelligence_reports_${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Clear all research runs
  async function handleClearRuns() {
    if (!user?.uid) return;
    setClearing(true);
    try {
      await clearAllUserRuns(user.uid);
      setRunCount(0);
      setShowClearConfirm(false);
    } catch (e) {
      console.error("Failed to clear history", e);
    } finally {
      setClearing(false);
    }
  }

  if (!isOpen) return null;

  const name = user?.displayName ?? user?.email?.split("@")[0] ?? "You";
  const initial = name.charAt(0).toUpperCase();
  const avatarUrl = user?.photoURL || user?.providerData?.find((p) => p.photoURL)?.photoURL;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Dialog */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 w-full max-w-3xl overflow-hidden rounded-2xl border border-line bg-surface text-ink shadow-2xl transition-all my-auto"
      >
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-brand" />
              <span className="font-mono text-[10.5px] uppercase tracking-wider text-muted">
                {"05 // SYSTEM SETTINGS & PREFERENCES"}
              </span>
            </div>
            <h2 id={titleId} className="mt-1 font-serif text-2xl font-normal text-ink">
              Workspace Settings
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {savedBadge && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 animate-fade-in">
                <span className="h-1 w-1 rounded-full bg-emerald-500" />
                Saved
              </span>
            )}
            <button
              onClick={onClose}
              title="Close Settings (Esc)"
              className="rounded-lg p-2 text-muted transition hover:bg-surface-2 hover:text-ink"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-line bg-canvas/40 px-6 py-2 gap-2 overflow-x-auto text-[13px] font-mono">
          <button
            onClick={() => setActiveTab("model")}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 transition ${
              activeTab === "model"
                ? "bg-surface text-ink font-semibold border border-line shadow-xs"
                : "text-muted hover:text-ink"
            }`}
          >
            <span>01</span>
            <span>Runtime & Model</span>
          </button>

          <button
            onClick={() => setActiveTab("decision")}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 transition ${
              activeTab === "decision"
                ? "bg-surface text-ink font-semibold border border-line shadow-xs"
                : "text-muted hover:text-ink"
            }`}
          >
            <span>02</span>
            <span>Decision Engine</span>
          </button>

          <button
            onClick={() => setActiveTab("account")}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 transition ${
              activeTab === "account"
                ? "bg-surface text-ink font-semibold border border-line shadow-xs"
                : "text-muted hover:text-ink"
            }`}
          >
            <span>03</span>
            <span>Account & Identity</span>
          </button>

          <button
            onClick={() => setActiveTab("data")}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 transition ${
              activeTab === "data"
                ? "bg-surface text-ink font-semibold border border-line shadow-xs"
                : "text-muted hover:text-ink"
            }`}
          >
            <span>04</span>
            <span>Data & Export</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="max-h-[65vh] overflow-y-auto px-6 py-5 space-y-6">
          {/* TAB 1: RUNTIME & MODEL */}
          {activeTab === "model" && (
            <div className="space-y-6">
              {/* Default Mode */}
              <div>
                <label className="block text-sm font-medium text-ink">Default Research Mode</label>
                <p className="mt-0.5 text-xs text-muted">
                  The initial agent strategy pre-selected whenever you open the research workspace.
                </p>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    {
                      id: "deep",
                      num: "01",
                      label: "Deep Research",
                      desc: "Autonomous multi-turn investigation with deep scraping and decision synthesis.",
                    },
                    {
                      id: "search",
                      num: "02",
                      label: "Web Search",
                      desc: "Sub-3-second targeted search answering factual questions directly.",
                    },
                    {
                      id: "company",
                      num: "03",
                      label: "Company Focus",
                      desc: "Official documentation, product releases, and changelog verification.",
                    },
                    {
                      id: "market",
                      num: "04",
                      label: "Market Analysis",
                      desc: "Competitive landscape breakdown, vendor comparisons & pricing matrices.",
                    },
                  ].map((m) => {
                    const isSelected = defaultMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setDefaultMode(m.id as "deep" | "search" | "company" | "market");
                          persist({ default_mode: m.id as "deep" | "search" | "company" | "market" });
                        }}
                        className={`text-left rounded-xl p-3 border transition ${
                          isSelected
                            ? "border-brand bg-brand-50/20 ring-1 ring-brand text-ink"
                            : "border-line bg-canvas/30 text-muted hover:border-line-2 hover:text-ink"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] text-muted">{`${m.num} // MODE`}</span>
                          {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-brand" />}
                        </div>
                        <div className="mt-1 text-sm font-medium text-ink">{m.label}</div>
                        <div className="mt-0.5 text-xs text-muted line-clamp-2">{m.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Model Choice */}
              <div className="border-t border-line pt-5">
                <label className="block text-sm font-medium text-ink">Primary Reasoning Model</label>
                <p className="mt-0.5 text-xs text-muted">
                  Underlying Gemini engine driving the planner, evidence analyst, and synthesizer.
                </p>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setModelChoice("gemini-1.5-flash");
                      persist({ model_choice: "gemini-1.5-flash" });
                    }}
                    className={`text-left rounded-xl p-3 border transition ${
                      modelChoice === "gemini-1.5-flash"
                        ? "border-brand bg-brand-50/20 ring-1 ring-brand text-ink"
                        : "border-line bg-canvas/30 text-muted hover:border-line-2 hover:text-ink"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10.5px] font-semibold text-brand">RECOMMENDED</span>
                      {modelChoice === "gemini-1.5-flash" && <span className="h-1.5 w-1.5 rounded-full bg-brand" />}
                    </div>
                    <div className="mt-1 text-sm font-medium text-ink">Gemini 1.5 Flash</div>
                    <div className="mt-0.5 text-xs text-muted">Sub-second token streaming, agile parallel queries.</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setModelChoice("gemini-1.5-pro");
                      persist({ model_choice: "gemini-1.5-pro" });
                    }}
                    className={`text-left rounded-xl p-3 border transition ${
                      modelChoice === "gemini-1.5-pro"
                        ? "border-brand bg-brand-50/20 ring-1 ring-brand text-ink"
                        : "border-line bg-canvas/30 text-muted hover:border-line-2 hover:text-ink"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10.5px] text-purple">DEEP REASONING</span>
                      {modelChoice === "gemini-1.5-pro" && <span className="h-1.5 w-1.5 rounded-full bg-purple" />}
                    </div>
                    <div className="mt-1 text-sm font-medium text-ink">Gemini 1.5 Pro</div>
                    <div className="mt-0.5 text-xs text-muted">Exhaustive comparative synthesis for dense strategic briefs.</div>
                  </button>
                </div>
              </div>

              {/* Temperature & Web Sources */}
              <div className="border-t border-line pt-5 grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-ink">Reasoning Temperature</label>
                  <p className="mt-0.5 text-xs text-muted">Controls factual determinism vs creative scope.</p>
                  <div className="mt-2.5 flex gap-2">
                    {[
                      { val: 0.1, label: "0.1 Analytical" },
                      { val: 0.2, label: "0.2 Balanced" },
                      { val: 0.4, label: "0.4 Broad" },
                    ].map((t) => (
                      <button
                        key={t.val}
                        type="button"
                        onClick={() => {
                          setTemperature(t.val);
                          persist({ temperature: t.val });
                        }}
                        className={`flex-1 rounded-lg py-1.5 text-xs font-mono transition border ${
                          temperature === t.val
                            ? "border-brand bg-brand-50 text-brand font-semibold"
                            : "border-line bg-canvas/30 text-muted hover:text-ink"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-ink">Max Sources Per Sub-Task</label>
                  <p className="mt-0.5 text-xs text-muted">Depth of web crawl per decomposed research topic.</p>
                  <div className="mt-2.5 flex gap-2">
                    {[
                      { val: 5, label: "5 sources" },
                      { val: 8, label: "8 sources" },
                      { val: 12, label: "12 sources" },
                    ].map((s) => (
                      <button
                        key={s.val}
                        type="button"
                        onClick={() => {
                          setMaxSources(s.val);
                          persist({ max_sources: s.val });
                        }}
                        className={`flex-1 rounded-lg py-1.5 text-xs font-mono transition border ${
                          maxSources === s.val
                            ? "border-brand bg-brand-50 text-brand font-semibold"
                            : "border-line bg-canvas/30 text-muted hover:text-ink"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Living Mosaic Toggle */}
              <div className="border-t border-line pt-5 flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium text-ink">Living Blue Pixel Mosaic</div>
                  <div className="text-xs text-muted">
                    Render real-time generative pixel animations behind workspace cards.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !mosaicEnabled;
                    setMosaicEnabled(next);
                    persist({ mosaic_enabled: next });
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    mosaicEnabled ? "bg-brand" : "bg-line-2"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ease-in-out ${
                      mosaicEnabled ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: DECISION ENGINE */}
          {activeTab === "decision" && (
            <div className="space-y-6">
              <div className="rounded-xl border border-line bg-canvas/30 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="font-mono text-xs font-semibold uppercase tracking-wider text-ink">
                      Laya Decision Engine v1.4
                    </span>
                  </div>
                  <span className="rounded bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    Active & Calibrated
                  </span>
                </div>
                <p className="mt-2 text-xs text-muted">
                  Evaluates extracted web claims with type-safe confidence scoring, multi-source contradiction detection,
                  and strategic executive impact ratings.
                </p>
              </div>

              {/* Contradiction Detection */}
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium text-ink">Strict Contradiction Detection</div>
                  <div className="text-xs text-muted">
                    Automatically flag conflicting statements between official vendor docs and third-party news.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !contradictionDetection;
                    setContradictionDetection(next);
                    persist({ contradiction_detection: next });
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    contradictionDetection ? "bg-brand" : "bg-line-2"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ease-in-out ${
                      contradictionDetection ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Atomic Extraction */}
              <div className="border-t border-line pt-5 flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium text-ink">Atomic Verbatim Evidence Quotes</div>
                  <div className="text-xs text-muted">
                    Isolate exact grounded sentences from scanned web pages as cryptographic claim evidence.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !atomicExtraction;
                    setAtomicExtraction(next);
                    persist({ atomic_extraction: next });
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    atomicExtraction ? "bg-brand" : "bg-line-2"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ease-in-out ${
                      atomicExtraction ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Minimum Impact Score */}
              <div className="border-t border-line pt-5">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-ink">Minimum Strategic Impact Filter</label>
                  <span className="font-mono text-xs text-brand font-semibold">{minImpactScore}/100</span>
                </div>
                <p className="mt-0.5 text-xs text-muted">
                  Findings with lower impact scores will be downgraded to background monitoring footnotes.
                </p>
                <div className="mt-3 flex gap-2">
                  {[
                    { val: 10, label: "10 (Sensitive)" },
                    { val: 15, label: "15 (Standard)" },
                    { val: 30, label: "30 (Major Only)" },
                  ].map((lvl) => (
                    <button
                      key={lvl.val}
                      type="button"
                      onClick={() => {
                        setMinImpactScore(lvl.val);
                        persist({ min_impact_score: lvl.val });
                      }}
                      className={`flex-1 rounded-lg py-1.5 text-xs font-mono transition border ${
                        minImpactScore === lvl.val
                          ? "border-brand bg-brand-50 text-brand font-semibold"
                          : "border-line bg-canvas/30 text-muted hover:text-ink"
                      }`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: ACCOUNT & IDENTITY */}
          {activeTab === "account" && (
            <div className="space-y-6">
              {/* Profile Card */}
              <div className="rounded-xl border border-line bg-canvas/30 p-5">
                <div className="flex items-center gap-4">
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={avatarUrl}
                      alt={name}
                      referrerPolicy="no-referrer"
                      className="h-16 w-16 rounded-full object-cover border border-line shadow-sm"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand text-2xl font-semibold text-white">
                      {initial}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="text-lg font-medium text-ink">{name}</div>
                    <div className="text-sm text-muted">{user?.email ?? "No email provided"}</div>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-0.5 font-mono text-[11px] text-muted border border-line">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z" />
                        </svg>
                        Google Account
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Authenticated
                      </span>
                    </div>
                  </div>
                </div>

                {/* UID Section */}
                <div className="mt-5 border-t border-line pt-4 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-mono text-muted">FIREBASE USER ID: </span>
                    <span className="font-mono text-ink">{user?.uid ?? "Unknown"}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (user?.uid) {
                        navigator.clipboard.writeText(user.uid);
                        setCopiedUid(true);
                        setTimeout(() => setCopiedUid(false), 2000);
                      }
                    }}
                    className="font-mono text-brand hover:underline"
                  >
                    {copiedUid ? "Copied!" : "Copy UID"}
                  </button>
                </div>
              </div>

              {/* Sign Out Button */}
              <div className="border-t border-line pt-5 flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium text-ink">Sign Out of Session</div>
                  <div className="text-xs text-muted">Terminate active authentication and return to login.</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    logout();
                  }}
                  className="rounded-lg border border-danger/20 bg-danger/10 px-4 py-2 text-xs font-medium text-danger transition hover:bg-danger/20"
                >
                  Sign Out
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: DATA & EXPORT */}
          {activeTab === "data" && (
            <div className="space-y-6">
              {/* Metrics */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-line bg-canvas/30 p-4">
                  <div className="font-mono text-[10px] uppercase text-muted">Archived Research Runs</div>
                  <div className="mt-1 font-serif text-2xl font-medium text-ink">
                    {runCount !== null ? runCount : "..."}
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted">Stored in Firestore runs collection</div>
                </div>

                <div className="rounded-xl border border-line bg-canvas/30 p-4">
                  <div className="font-mono text-[10px] uppercase text-muted">Saved Reports & Dossiers</div>
                  <div className="mt-1 font-serif text-2xl font-medium text-ink">
                    {reportCount !== null ? reportCount : "..."}
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted">Full reports available for reload</div>
                </div>
              </div>

              {/* Export Buttons */}
              <div className="border-t border-line pt-5">
                <div className="text-sm font-medium text-ink">Export Archive</div>
                <p className="mt-0.5 text-xs text-muted">
                  Download all your autonomous research history and synthesized strategic briefs for offline analysis.
                </p>
                <div className="mt-3 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="flex items-center gap-2 rounded-lg border border-line bg-canvas/40 px-3.5 py-2 text-xs font-medium text-ink transition hover:border-brand hover:text-brand"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
                    </svg>
                    Download JSON Archive
                  </button>

                  <button
                    type="button"
                    onClick={handleExportMarkdown}
                    className="flex items-center gap-2 rounded-lg border border-line bg-canvas/40 px-3.5 py-2 text-xs font-medium text-ink transition hover:border-brand hover:text-brand"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
                    </svg>
                    Download Markdown Dossiers (.md)
                  </button>
                </div>
              </div>

              {/* Clear History Danger Zone */}
              <div className="border-t border-line pt-5">
                <div className="text-sm font-medium text-danger">Purge Research History</div>
                <p className="mt-0.5 text-xs text-muted">
                  Permanently delete all research run timeline records from your Firestore database. Saved reports will remain intact.
                </p>

                {showClearConfirm ? (
                  <div className="mt-3 rounded-lg border border-danger/30 bg-danger/10 p-3">
                    <div className="text-xs font-semibold text-danger">Are you sure? This cannot be undone.</div>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        disabled={clearing}
                        onClick={handleClearRuns}
                        className="rounded bg-danger px-3 py-1 text-xs font-medium text-white hover:bg-danger/90 disabled:opacity-50"
                      >
                        {clearing ? "Deleting..." : "Yes, purge all runs"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowClearConfirm(false)}
                        className="rounded border border-line px-3 py-1 text-xs text-muted hover:text-ink"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowClearConfirm(true)}
                    className="mt-3 rounded-lg border border-danger/20 bg-danger/10 px-3.5 py-2 text-xs font-medium text-danger transition hover:bg-danger/20"
                  >
                    Clear History Archive
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-line bg-canvas/30 px-6 py-3.5">
          <span className="font-mono text-[11px] text-muted">
            Preferences auto-persist to Firestore & local storage
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-brand px-4 py-1.5 text-xs font-medium text-white shadow-xs transition hover:bg-brand-hover"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
