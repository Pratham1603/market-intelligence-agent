"use client";

import { useRef, useState, useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { streamResearch } from "@/lib/sse";
import { createRun, updateRunStatus, saveResult, type SourceLite, type RunResult, type SavedReportDoc } from "@/lib/firestore";
import type { RunStatus, SSEEvent, CostBreakdown, Decision } from "@/lib/types";
import { Markdown } from "./Markdown";
import { JevInspector, type JevDebug } from "./JevInspector";
import { MosaicBackground } from "./MosaicBackground";

interface Step { key: string; label: string; sublabel?: string; state: "active" | "done" | "error"; }
interface Plan { entities: string[]; tasks: { type: string; description: string }[]; }
interface EvidenceItem { claim: string; source_url: string; source_type?: string; entity?: string; topic?: string; excerpt?: string; }
interface KeyChange { title: string; bullets: string[]; impact: "high" | "medium" | "low" | "monitor"; quote?: string; quote_attribution?: string; }
interface Report { title?: string; executive_summary?: string; key_changes?: KeyChange[]; recommended_actions?: string[]; }

const SUGGESTIONS = [
  "What changed in Anthropic's API pricing and models recently?",
  "Which payment gateway should I use for my SaaS?",
  "Compare the newest models from OpenAI, Anthropic, and Google.",
];

const IMPACT_STYLE: Record<string, string> = {
  high: "bg-danger-bg text-danger",
  medium: "bg-warn-bg text-warn",
  low: "bg-brand-50 text-brand",
  monitor: "bg-purple-bg text-purple",
};

function hostOf(url?: string): string {
  if (!url) return "";
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
}
function favicon(url?: string): string {
  const h = hostOf(url);
  return h ? `https://www.google.com/s2/favicons?domain=${h}&sz=64` : "";
}
function mergeSources(existing: SourceLite[], incoming: SourceLite[]): SourceLite[] {
  const map = new Map<string, SourceLite>();
  for (const s of existing) if (s.url) map.set(s.url, s);
  for (const s of incoming) {
    if (!s.url) continue;
    const prev = map.get(s.url) ?? {};
    map.set(s.url, { ...prev, ...s, title: s.title ?? prev.title, description: s.description ?? prev.description });
  }
  return Array.from(map.values());
}

interface ResearchViewProps {
  loadedReport?: SavedReportDoc | null;
  onClearLoadedReport?: () => void;
  initialQuery?: string | null;
  resetSignal?: number;
}

export function ResearchView({
  loadedReport,
  onClearLoadedReport,
  initialQuery,
  resetSignal,
}: ResearchViewProps = {}) {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [running, setRunning] = useState(false);
  const [selectedMode, setSelectedMode] = useState<"deep" | "search" | "company" | "market">(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("mi_pref_mode");
      if (saved === "deep" || saved === "search" || saved === "company" || saved === "market") {
        return saved;
      }
    }
    return "deep";
  });
  const [steps, setSteps] = useState<Step[]>([]);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [sources, setSources] = useState<SourceLite[]>([]);
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [contradictions, setContradictions] = useState<string[]>([]);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [jevDebug, setJevDebug] = useState<JevDebug | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [cost, setCost] = useState<CostBreakdown | null>(null);
  const [answer, setAnswer] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeQuery, setActiveQuery] = useState("");

  const [showProgress, setShowProgress] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("mi_show_progress");
      if (saved !== null) return saved === "true";
    }
    return true;
  });

  const [showSources, setShowSources] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("mi_show_sources");
      if (saved !== null) return saved === "true";
    }
    return true;
  });

  function toggleProgress() {
    setShowProgress((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("mi_show_progress", String(next));
      }
      return next;
    });
  }

  function toggleSources() {
    setShowSources((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("mi_show_sources", String(next));
      }
      return next;
    });
  }

  const abortRef = useRef<AbortController | null>(null);
  const seqRef = useRef(0);
  const activeToolKey = useRef<string | null>(null);
  const refs = useRef<RunResult>({ answer: "", report: null, sources: [], evidence: [], decisions: [], plan: null, cost: null });

  // Handle report loaded from Firestore Archive
  useEffect(() => {
    if (!loadedReport) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRunning(false);
    setErrorMsg(null);
    const title = loadedReport.title || "Loaded Report";
    setQuery(title);
    setActiveQuery(title);
    setReport({
      title: loadedReport.title,
      executive_summary: loadedReport.executive_summary,
      key_changes: (loadedReport.key_changes as KeyChange[]) ?? [],
      recommended_actions: loadedReport.recommended_actions ?? [],
    });
    setAnswer(loadedReport.executive_summary || "");
    setPlan((loadedReport.plan as Plan) ?? null);
    setSources(loadedReport.sources ?? []);
    setEvidence((loadedReport.evidence as EvidenceItem[]) ?? []);
    setContradictions([]);
    setDecision((loadedReport.decisions?.[0] as Decision) ?? null);
    setJevDebug(null);
    setCost((loadedReport.cost as CostBreakdown) ?? null);
    setSteps([
      {
        key: "loaded",
        label: "Loaded from Firestore Archive",
        sublabel: "Viewing full saved intelligence dossier",
        state: "done",
      },
    ]);
  }, [loadedReport]);

  // Handle rerun query from History
  useEffect(() => {
    if (!initialQuery) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setQuery(initialQuery);
    run(initialQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  // Handle New Research reset signal
  useEffect(() => {
    if (resetSignal === undefined || resetSignal === 0) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setQuery("");
    setActiveQuery("");
    setRunning(false);
    setErrorMsg(null);
    setAnswer("");
    setSteps([]);
    setPlan(null);
    setSources([]);
    setEvidence([]);
    setContradictions([]);
    setDecision(null);
    setJevDebug(null);
    setReport(null);
    setCost(null);
    onClearLoadedReport?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetSignal]);

  function upsertStep(next: Step) {
    setSteps((prev) => {
      const idx = prev.findIndex((s) => s.key === next.key);
      if (idx === -1) return [...prev, next];
      const copy = [...prev]; copy[idx] = { ...copy[idx], ...next }; return copy;
    });
  }
  function markActiveDone() {
    setSteps((prev) => prev.map((s) => (s.state === "active" ? { ...s, state: "done" } : s)));
  }

  async function run(q: string) {
    if (!q.trim() || running || !user) return;
    setRunning(true); setErrorMsg(null); setAnswer(""); setSteps([]); setPlan(null);
    setSources([]); setEvidence([]); setContradictions([]); setDecision(null); setJevDebug(null);
    setReport(null); setCost(null); setActiveQuery(q);
    seqRef.current = 0; activeToolKey.current = null;
    refs.current = { answer: "", report: null, sources: [], evidence: [], decisions: [], plan: null, cost: null };

    let runId: string | null = null;
    try { runId = await createRun(user.uid, q, selectedMode); } catch (e) { console.error("createRun failed", e); }
    const idToken = await user.getIdToken().catch(() => null);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamResearch({
        query: q,
        runId: runId ?? crypto.randomUUID(),
        mode: selectedMode,
        idToken,
        signal: controller.signal,
        onEvent: (ev) => handleEvent(ev, runId, q),
      });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Stream failed.");
      markActiveDone(); upsertStep({ key: "error", label: "Research failed", state: "error" });
    } finally { setRunning(false); abortRef.current = null; }
  }

  function addSources(incoming: SourceLite[]) {
    setSources((prev) => { const merged = mergeSources(prev, incoming); refs.current.sources = merged; return merged; });
  }

  function handleEvent(ev: SSEEvent, runId: string | null, q: string) {
    const p = (ev.payload ?? {}) as Record<string, unknown>;
    switch (ev.type) {
      case "status": {
        if (ev.status && runId) updateRunStatus(runId, ev.status as RunStatus).catch(() => {});
        break;
      }
      case "node": {
        markActiveDone();
        if (p.tool) {
          const key = `tool-${seqRef.current++}`;
          activeToolKey.current = key;
          const args = (p.args ?? {}) as Record<string, unknown>;
          const detail = (args.query as string) || (args.url as string) || (args.domain as string) || "";
          upsertStep({ key, label: String(p.label ?? p.tool), sublabel: detail, state: "active" });
        } else {
          upsertStep({ key: ev.node ?? "node", label: String(p.label ?? "Working"), state: "active" });
        }
        break;
      }
      case "data": {
        // IMPORTANT: finalize carries evidence+sources+report together — handle it FIRST.
        if (ev.node === "finalize") {
          if (p.report) { setReport(p.report as Report); refs.current.report = p.report as Record<string, unknown>; }
          if (p.answer) { setAnswer(String(p.answer)); refs.current.answer = String(p.answer); }
          if (Array.isArray(p.sources) && p.sources.length) addSources(p.sources as SourceLite[]);
          if (Array.isArray(p.evidence)) { setEvidence(p.evidence as EvidenceItem[]); refs.current.evidence = p.evidence as unknown as Record<string, unknown>[]; }
          if (Array.isArray(p.decisions)) { const d = p.decisions as Decision[]; if (d[0]) setDecision(d[0]); refs.current.decisions = d as unknown as Record<string, unknown>[]; }
          if (p.cost) { setCost(p.cost as CostBreakdown); refs.current.cost = p.cost as Record<string, unknown>; }
        } else if (p.plan) {
          const pl = p.plan as Plan; setPlan(pl); refs.current.plan = pl as unknown as Record<string, unknown>;
          upsertStep({ key: "planner", label: "Planner: research plan ready", sublabel: `${pl.tasks?.length ?? 0} tasks`, state: "done" });
        } else if (p.tool) {
          if (p.summary && activeToolKey.current) upsertStep({ key: activeToolKey.current, label: "", sublabel: String(p.summary), state: "done" });
          if (Array.isArray(p.sources) && p.sources.length) addSources(p.sources as SourceLite[]);
        } else if (ev.node === "evidence_analyst") {
          const evi = (p.evidence as EvidenceItem[]) ?? [];
          setEvidence(evi); refs.current.evidence = evi as unknown as Record<string, unknown>[];
          if (Array.isArray(p.contradictions)) setContradictions(p.contradictions as string[]);
        } else if (ev.node === "decision") {
          const decs = (p.decisions as Decision[]) ?? [];
          if (decs[0]) setDecision(decs[0]);
          refs.current.decisions = decs as unknown as Record<string, unknown>[];
          if (p.jev_debug) setJevDebug(p.jev_debug as JevDebug);
        }
        break;
      }
      case "token": { setAnswer((prev) => prev + String(p.token ?? "")); break; }
      case "error": {
        setErrorMsg(String(p.message ?? "Backend error."));
        markActiveDone(); upsertStep({ key: "error", label: "Research failed", state: "error" });
        break;
      }
      case "done": {
        markActiveDone();
        if (ev.status !== "error") {
          upsertStep({ key: "done", label: "Report ready", state: "done" });
          if (runId && user) { saveResult(user.uid, runId, q, refs.current, selectedMode).catch(() => {}); updateRunStatus(runId, "complete").catch(() => {}); }
        }
        break;
      }
    }
  }

  const started = steps.length > 0 || answer.length > 0 || !!report;
  const summary = report?.executive_summary || answer;
  const [copied, setCopied] = useState(false);

  function getReportMarkdownText(): string {
    const title = report?.title || activeQuery || "Market Intelligence Report";
    const keyChanges = report?.key_changes ?? [];
    const actions = report?.recommended_actions ?? [];
    let md = `# ${title}\n\n`;
    md += `*Generated by Autonomous Market Intelligence Layer on ${new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}*\n\n`;

    if (decision) {
      const real = (decision.is_real_change ?? 0) >= 0.5 ? "Yes" : "Unclear";
      md += `| Real Change? | Change Type | Impact Score | Strategic Recommendation |\n`;
      md += `| :--- | :--- | :--- | :--- |\n`;
      md += `| **${real}** (${Math.round((decision.is_real_change ?? 0) * 100)}% conf) | **${decision.change_type ?? "—"}** | **${Math.round(decision.impact_score ?? 0)}/100** (${decision.impact_label ?? ""}) | **${decision.recommended_action ?? "—"}** |\n\n`;
    }

    if (summary) {
      md += `## Executive Summary\n\n${summary}\n\n`;
    }

    if (keyChanges.length > 0) {
      md += `## Key Findings\n\n`;
      keyChanges.forEach((kc, i) => {
        md += `### ${i + 1}. ${kc.title} [${kc.impact.toUpperCase()}]\n\n`;
        if (kc.bullets?.length > 0) {
          kc.bullets.forEach((b) => {
            md += `- ${b}\n`;
          });
          md += `\n`;
        }
        if (kc.quote) {
          md += `> "${kc.quote}" ${kc.quote_attribution ? `— *${kc.quote_attribution}*` : ""}\n\n`;
        }
      });
    }

    if (actions.length > 0) {
      md += `## Recommended Strategic Actions\n\n`;
      actions.forEach((act) => {
        md += `- ${act}\n`;
      });
      md += `\n`;
    }

    if (sources.length > 0) {
      md += `## Ground-Truth Sources\n\n`;
      sources.forEach((s, idx) => {
        md += `${idx + 1}. [${s.title || s.url}](${s.url})\n`;
      });
      md += `\n`;
    }

    return md;
  }

  function handleCopyReport() {
    const text = getReportMarkdownText();
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleDownloadMarkdown() {
    const text = getReportMarkdownText();
    const titleSlug = (report?.title || activeQuery || "market_intelligence_report")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .slice(0, 50);
    const blob = new Blob([text], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${titleSlug}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handlePrintPdf() {
    window.print();
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-canvas">
      <div className="border-b border-line bg-surface px-6 py-4 z-20">
        <form onSubmit={(e) => { e.preventDefault(); run(query); }} className="mx-auto flex max-w-3xl items-center gap-2">
          <div className="flex flex-1 items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2.5 focus-within:border-brand focus-within:ring-1 focus-within:ring-brand/30">
            <SearchIcon />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                selectedMode === "company"
                  ? "Enter a company or product to analyze (e.g. Anthropic, Stripe, OpenAI)…"
                  : selectedMode === "market"
                  ? "Analyze market trends, pricing shifts, or industry dynamics…"
                  : selectedMode === "search"
                  ? "Search the live web for facts, announcements, or documentation…"
                  : "Ask anything about a company, product, or market…"
              }
              className="flex-1 bg-transparent text-[14.5px] text-ink outline-none placeholder:text-muted"
            />
          </div>
          <button type="submit" disabled={running || !query.trim()} className="flex h-10 w-11 items-center justify-center rounded-xl bg-brand text-white shadow-sm transition hover:bg-brand-600 disabled:opacity-40" aria-label="Run research">
            {running ? <Spinner /> : <SendIcon />}
          </button>
        </form>
        <div className="mx-auto mt-3 flex max-w-3xl flex-wrap items-center justify-center gap-2 font-mono text-[11.5px]">
          <button
            type="button"
            onClick={() => setSelectedMode("deep")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 transition ${
              selectedMode === "deep"
                ? "bg-brand-50 text-brand border border-brand/20 font-semibold"
                : "border border-line text-muted hover:text-ink hover:bg-surface-2"
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-blue-500" /> Deep Research
          </button>
          <button
            type="button"
            onClick={() => setSelectedMode("search")}
            className={`rounded-full px-3 py-1 transition ${
              selectedMode === "search"
                ? "bg-brand-50 text-brand border border-brand/20 font-semibold"
                : "border border-line text-muted hover:text-ink hover:bg-surface-2"
            }`}
          >
            Web Search
          </button>
          <button
            type="button"
            onClick={() => setSelectedMode("company")}
            className={`rounded-full px-3 py-1 transition ${
              selectedMode === "company"
                ? "bg-brand-50 text-brand border border-brand/20 font-semibold"
                : "border border-line text-muted hover:text-ink hover:bg-surface-2"
            }`}
          >
            Company Focus
          </button>
          <button
            type="button"
            onClick={() => setSelectedMode("market")}
            className={`rounded-full px-3 py-1 transition ${
              selectedMode === "market"
                ? "bg-brand-50 text-brand border border-brand/20 font-semibold"
                : "border border-line text-muted hover:text-ink hover:bg-surface-2"
            }`}
          >
            Market Analysis
          </button>
        </div>

        <div className="mx-auto mt-2 max-w-2xl text-center font-mono text-[11px] text-muted">
          {selectedMode === "deep" && (
            <span><strong>Deep Research:</strong> Autonomous multi-turn investigation with web scraping, atomic evidence extraction & decision analysis.</span>
          )}
          {selectedMode === "search" && (
            <span><strong>Fast Web Search:</strong> Rapid targeted search answering your query in seconds without deep loops.</span>
          )}
          {selectedMode === "company" && (
            <span><strong>Company Focus:</strong> Deep dive into the company&apos;s official releases, documentation, brand & pricing.</span>
          )}
          {selectedMode === "market" && (
            <span><strong>Market Analysis:</strong> Comprehensive market dynamics, competitor alternatives, and pricing benchmarks.</span>
          )}
        </div>
      </div>

      <MosaicBackground
        scene="columns"
        interactive={true}
        showRuler={false}
        className="flex-1 overflow-hidden"
        contentClassName="h-full overflow-y-auto px-6 py-8"
      >
        {!started ? (
          <EmptyState
            selectedMode={selectedMode}
            onPick={(s) => {
              setQuery(s);
              run(s);
            }}
          />
        ) : (
          <div className="mx-auto flex w-full max-w-[1750px] flex-col items-start gap-5 transition-all duration-300 lg:flex-row">
            {/* Left: Research progress */}
            {showProgress ? (
              <div className="w-full shrink-0 transition-all duration-300 lg:w-[310px] xl:w-[340px]">
                <div className="rounded-2xl border border-line bg-surface/95 shadow-xl backdrop-blur-md">
                  <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <h3 className="font-serif text-[16px] font-normal tracking-tight text-ink">Research progress</h3>
                      {steps.length > 0 && (
                        <span className="font-mono rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand">
                          {steps.filter((s) => s.state === "done").length}/{steps.length}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={toggleProgress}
                      title="Collapse research progress (hide to left)"
                      className="rounded-lg p-1.5 text-muted transition hover:bg-surface-2 hover:text-ink"
                      aria-label="Collapse research progress"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m11 17-5-5 5-5" />
                        <path d="m18 17-5-5 5-5" />
                      </svg>
                    </button>
                  </div>
                  <div className="p-5">
                    <ol className="space-y-4">
                      {steps.map((s) => (
                        <li key={s.key} className="flex gap-3">
                          <StepIcon state={s.state} />
                          <div className="min-w-0 pt-0.5">
                            {s.label && <div className="text-[14px] font-medium text-ink">{s.label}</div>}
                            {s.sublabel && <div className="truncate text-xs text-muted">{s.sublabel}</div>}
                          </div>
                        </li>
                      ))}
                    </ol>
                    {jevDebug && <JevInspector debug={jevDebug} />}
                  </div>
                </div>
              </div>
            ) : (
              <div className="shrink-0 transition-all duration-300">
                <button
                  type="button"
                  onClick={toggleProgress}
                  title="Expand research progress"
                  className="group flex flex-col items-center gap-2.5 rounded-xl border border-line bg-surface/95 px-2.5 py-3.5 shadow-lg backdrop-blur-md transition hover:border-brand hover:bg-surface-2"
                >
                  <div className="rounded-md p-1 text-muted transition group-hover:bg-brand-50 group-hover:text-brand">
                    <svg className="transition transform group-hover:translate-x-0.5" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m6 17 5-5-5-5" />
                      <path d="m13 17 5-5-5-5" />
                    </svg>
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted [writing-mode:vertical-lr] rotate-180">
                    Progress
                  </span>
                </button>
              </div>
            )}

            {/* Center: the final report (expands to fill all available width) */}
            <div className="min-w-0 flex-1 transition-all duration-300">
              <Card
                title="Final report"
                className="printable-report"
                headerAction={
                  <div className="flex items-center gap-2">
                    {/* Panel restore buttons */}
                    {(!showProgress || !showSources) && (
                      <div className="flex items-center gap-1.5">
                        {!showProgress && (
                          <button
                            type="button"
                            onClick={toggleProgress}
                            className="flex items-center gap-1 rounded-lg border border-line bg-surface-2 px-2.5 py-1 font-mono text-[11px] text-muted transition hover:border-brand hover:text-ink"
                            title="Expand research progress"
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="m6 17 5-5-5-5" />
                              <path d="m13 17 5-5-5-5" />
                            </svg>
                            <span>Progress</span>
                          </button>
                        )}
                        {!showSources && (
                          <button
                            type="button"
                            onClick={toggleSources}
                            className="flex items-center gap-1 rounded-lg border border-line bg-surface-2 px-2.5 py-1 font-mono text-[11px] text-muted transition hover:border-brand hover:text-ink"
                            title="Expand sources & evidence"
                          >
                            <span>Sources</span>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="m11 17-5-5 5-5" />
                              <path d="m18 17-5-5 5-5" />
                            </svg>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Quick Dossier Actions: Copy, Download MD, Print/PDF */}
                    {(summary || report) && (
                      <div className="flex items-center gap-1 border-l border-line pl-2 sm:gap-1.5 sm:pl-2.5">
                        <button
                          type="button"
                          onClick={handleCopyReport}
                          className="flex items-center gap-1 rounded-lg border border-line bg-surface-2 px-2.5 py-1 text-xs font-medium text-muted transition hover:border-brand hover:text-ink"
                          title="Copy full dossier to clipboard as Markdown"
                        >
                          {copied ? (
                            <>
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-emerald-500">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                              <span className="text-emerald-500 font-semibold">Copied!</span>
                            </>
                          ) : (
                            <>
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                                <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                              </svg>
                              <span>Copy</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={handleDownloadMarkdown}
                          className="flex items-center gap-1 rounded-lg border border-line bg-surface-2 px-2 py-1 text-xs font-medium text-muted transition hover:border-brand hover:text-ink"
                          title="Download dossier as Markdown file (.md)"
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="7 10 12 15 17 10" />
                            <line x1="12" x2="12" y1="15" y2="3" />
                          </svg>
                          <span>.md</span>
                        </button>

                        <button
                          type="button"
                          onClick={handlePrintPdf}
                          className="flex items-center gap-1.5 rounded-lg border border-line bg-surface-2 px-2.5 py-1 text-xs font-medium text-muted transition hover:border-brand hover:text-ink"
                          title="Export or Print PDF Dossier"
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="6 9 6 2 18 2 18 9" />
                            <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                            <rect width="12" height="8" x="6" y="14" />
                          </svg>
                          <span>Print / PDF</span>
                        </button>
                      </div>
                    )}
                  </div>
                }
              >
                <ReportTab
                  title={report?.title || activeQuery}
                  decision={decision}
                  summary={summary}
                  keyChanges={report?.key_changes ?? []}
                  actions={report?.recommended_actions ?? []}
                  plan={plan}
                  cost={cost}
                  sources={sources}
                  running={running}
                  errorMsg={errorMsg}
                />
              </Card>
            </div>

            {/* Right: sources + evidence */}
            {showSources ? (
              <div className="w-full shrink-0 space-y-6 transition-all duration-300 lg:w-[320px] xl:w-[360px]">
                <Card
                  title="Sources"
                  count={sources.length}
                  headerAction={
                    <button
                      type="button"
                      onClick={toggleSources}
                      title="Collapse sources & evidence (hide to right)"
                      className="rounded-lg p-1.5 text-muted transition hover:bg-surface-2 hover:text-ink"
                      aria-label="Collapse sources"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m6 17 5-5-5-5" />
                        <path d="m13 17 5-5-5-5" />
                      </svg>
                    </button>
                  }
                >
                  <SourcesList sources={sources} running={running} />
                </Card>
                <Card title="Evidence" count={evidence.length}>
                  <EvidenceTab evidence={evidence} contradictions={contradictions} running={running} />
                </Card>
              </div>
            ) : (
              <div className="shrink-0 transition-all duration-300">
                <button
                  type="button"
                  onClick={toggleSources}
                  title="Expand sources & evidence"
                  className="group flex flex-col items-center gap-2.5 rounded-xl border border-line bg-surface/95 px-2.5 py-3.5 shadow-lg backdrop-blur-md transition hover:border-brand hover:bg-surface-2"
                >
                  <div className="rounded-md p-1 text-muted transition group-hover:bg-brand-50 group-hover:text-brand">
                    <svg className="transition transform group-hover:-translate-x-0.5" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m11 17-5-5 5-5" />
                      <path d="m18 17-5-5 5-5" />
                    </svg>
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted [writing-mode:vertical-lr] rotate-180">
                    Sources {sources.length > 0 ? `(${sources.length})` : ""}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
      </MosaicBackground>
    </div>
  );
}

function ReportTab({ title, decision, summary, keyChanges, actions, plan, cost, sources, running, errorMsg }: {
  title: string; decision: Decision | null; summary: string; keyChanges: KeyChange[]; actions: string[]; plan: Plan | null; cost: CostBreakdown | null; sources?: SourceLite[]; running: boolean; errorMsg: string | null;
}) {
  return (
    <>
      {/* Print-only executive branding header */}
      <div className="hidden print:block print-banner">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-mono text-xs font-semibold uppercase tracking-wider text-black">
              {"AI Market Intelligence Layer // Executive Dossier"}
            </div>
            <div className="text-xs text-black/70">
              Autonomous Investigation & Laya Ground-Truth Verification
            </div>
          </div>
          <div className="text-right font-mono text-xs text-black/70">
            {new Date().toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}
          </div>
        </div>
      </div>

      <h2 className="font-serif text-2xl font-normal tracking-tight text-ink">{title}</h2>
      {errorMsg && <div className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{errorMsg}</div>}
      {decision && <DecisionCards d={decision} />}
      {plan && !decision && (
        <div className="mt-4 rounded-xl bg-brand-50/50 p-4">
          <div className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-brand">Research plan</div>
          <div className="mb-2 flex flex-wrap gap-1.5">{plan.entities?.map((e) => <span key={e} className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-medium text-ink-soft">{e}</span>)}</div>
          <ol className="space-y-1 text-[13px] text-ink-soft">{plan.tasks?.map((t, i) => <li key={i} className="flex gap-2"><span className="text-faint">{i + 1}.</span><span><span className="font-medium text-brand">[{t.type}]</span> {t.description}</span></li>)}</ol>
        </div>
      )}
      {summary ? (
        <div className="mt-5">
          <div className="mb-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">Executive summary</div>
          <Markdown>{summary}</Markdown>
          {running && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-brand align-middle" />}
        </div>
      ) : running ? <div className="mt-5 text-muted">Researching…</div> : null}

      {keyChanges.length > 0 && (
        <div className="mt-6">
          <div className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">Key findings</div>
          <div className="space-y-3">
            {keyChanges.map((kc, i) => (
              <div key={i} className="key-finding-card rounded-xl border border-line p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white">{i + 1}</span><span className="font-medium text-ink">{kc.title}</span></div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${IMPACT_STYLE[kc.impact] ?? IMPACT_STYLE.medium}`}>{kc.impact}</span>
                </div>
                {kc.bullets?.length > 0 && <ul className="mt-2 space-y-1 pl-8 text-[14px] text-ink-soft">{kc.bullets.map((b, j) => <li key={j} className="list-disc">{b}</li>)}</ul>}
                {kc.quote && <div className="mt-3 ml-8 rounded-lg bg-brand-50/50 p-3 text-[13px] italic text-ink-soft">“{kc.quote}” {kc.quote_attribution && <span className="not-italic text-muted">— {kc.quote_attribution}</span>}</div>}
              </div>
            ))}
          </div>
        </div>
      )}
      {actions.length > 0 && (
        <div className="mt-6">
          <div className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">Recommended actions</div>
          <ul className="space-y-1.5">{actions.map((a, i) => <li key={i} className="flex gap-2 text-[14px] text-ink-soft"><span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />{a}</li>)}</ul>
        </div>
      )}

      {/* Ground-truth citations for printed PDF dossier */}
      {sources && sources.length > 0 && (
        <div className="hidden print:block print-sources">
          <div className="font-mono text-xs font-semibold uppercase tracking-wider text-black mb-2">
            {"Ground-Truth Sources & References"} ({sources.length})
          </div>
          <ol className="space-y-1.5 text-xs text-black/80 list-decimal pl-4">
            {sources.map((s, idx) => (
              <li key={idx} className="leading-snug">
                <span className="font-medium">{s.title || s.url}</span>
                <span className="block text-black/60 text-[11px]">{s.url}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {cost && (
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-surface-2 px-4 py-3 text-xs text-muted print:hidden">
          <span className="font-medium text-ink-soft">Run cost</span>
          <span>Gemini {(cost.gemini_input_tokens ?? cost.openai_input_tokens) + (cost.gemini_output_tokens ?? cost.openai_output_tokens)} tok · ${(cost.gemini_usd ?? cost.openai_usd).toFixed(5)}</span>
          <span>Laya {cost.laya_input_tokens ?? cost.jev_input_tokens} tok · ${(cost.laya_usd ?? cost.jev_usd).toFixed(6)}</span>
          <span className="font-semibold text-ink">Total ${cost.total_usd.toFixed(5)}</span>
        </div>
      )}
    </>
  );
}

function DecisionCards({ d }: { d: Decision }) {
  const real = d.is_real_change ?? 0;
  return (
    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatCard tint="brand" label="Real change?" value={real >= 0.5 ? "Yes" : "Unclear"} sub={`${Math.round(real * 100)}% confidence`} />
      <StatCard tint="purple" label="Change type" value={d.change_type ?? "—"} sub={d.change_type_confidence != null ? `${Math.round(d.change_type_confidence * 100)}% conf` : ""} />
      <StatCard tint="danger" label="Impact" value={d.impact_score != null ? `${Math.round(d.impact_score)}/100` : "—"} sub={d.impact_label ?? ""} />
      <StatCard tint="teal" label="Recommendation" value={<span className="text-[12px] font-medium leading-tight">{d.recommended_action ?? "—"}</span>} sub="" />
    </div>
  );
}
const TINT: Record<string, string> = { brand: "bg-brand-50 text-brand", purple: "bg-purple-bg text-purple", danger: "bg-danger-bg text-danger", teal: "bg-teal-bg text-teal" };
function StatCard({ tint, label, value, sub }: { tint: string; label: string; value: React.ReactNode; sub: string }) {
  return (
    <div className="rounded-xl border border-line p-3">
      <div className={`mb-2 inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${TINT[tint]}`}>{label}</div>
      <div className="text-[15px] font-semibold capitalize text-ink">{value}</div>
      {sub && <div className="text-xs text-muted">{sub}</div>}
    </div>
  );
}

function EvidenceTab({ evidence, contradictions, running }: { evidence: EvidenceItem[]; contradictions: string[]; running: boolean }) {
  if (evidence.length === 0) return <p className="text-sm text-muted">{running ? "Extracting evidence…" : "No evidence extracted."}</p>;
  return (
    <div className="space-y-4">
      {contradictions.length > 0 && (
        <div className="rounded-xl bg-warn-bg px-4 py-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-warn">Contradictions found</div>
          <ul className="mt-1 space-y-1 text-[13px] text-ink-soft">{contradictions.map((c, i) => <li key={i} className="ml-4 list-disc">{c}</li>)}</ul>
        </div>
      )}
      <ul className="space-y-3">
        {evidence.map((e, i) => (
          <li key={i} className="rounded-xl border border-line p-4">
            <div className="text-[14px] text-ink">{e.claim}</div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {e.source_type && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand">{e.source_type}</span>}
              {e.entity && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-muted">{e.entity}</span>}
              {e.topic && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-muted">{e.topic}</span>}
            </div>
            {e.excerpt && <div className="mt-2 border-l-2 border-line pl-3 text-[13px] italic text-muted">“{e.excerpt}”</div>}
            <a href={e.source_url} target="_blank" rel="noreferrer" className="mt-2 flex items-center gap-1.5 truncate text-xs text-brand hover:underline"><SourceFavicon url={e.source_url} />{e.source_url}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SourceFavicon({ url }: { url?: string }) {
  const src = favicon(url);
  if (!src) return <span className="h-4 w-4 shrink-0 rounded bg-surface-2" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" width={16} height={16} className="h-4 w-4 shrink-0 rounded" />;
}

function SourcesList({ sources, running }: { sources: SourceLite[]; running: boolean }) {
  if (sources.length === 0) return <p className="text-sm text-muted">{running ? "Gathering sources…" : "No sources gathered yet."}</p>;
  return (
    <ul className="space-y-2.5">
      {sources.map((s, i) => (
        <li key={i} className="flex items-start gap-3 rounded-xl border border-line p-3 transition hover:border-brand/40">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-2"><SourceFavicon url={s.url} /></span>
          <div className="min-w-0 flex-1">
            <a href={s.url} target="_blank" rel="noreferrer" className="block truncate text-[14px] font-medium text-brand hover:underline">{s.title || hostOf(s.url) || s.url}</a>
            {s.description && <div className="mt-0.5 line-clamp-2 text-xs text-muted">{s.description}</div>}
            <div className="mt-1 truncate text-xs text-faint">{s.url}</div>
          </div>
          {s.type && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-faint">{s.type}</span>}
        </li>
      ))}
    </ul>
  );
}

function Card({
  title,
  count,
  headerAction,
  children,
  className,
}: {
  title: string;
  count?: number;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-line bg-surface/95 shadow-xl backdrop-blur-md ${className ?? ""}`}>
      <div className="flex items-center justify-between border-b border-line px-6 py-3.5">
        <div className="flex items-center gap-2">
          <h3 className="font-serif text-[16px] font-normal tracking-tight text-ink">{title}</h3>
          {count != null && count > 0 && (
            <span className="font-mono rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand">{count}</span>
          )}
        </div>
        {headerAction && <div>{headerAction}</div>}
      </div>
      <div className="p-6">{children}</div>
    </section>
  );
}

const MODE_CONFIG: Record<string, { num: string; label: string }> = {
  deep: { num: "01", label: "DEEP AGENT RUNTIME" },
  search: { num: "02", label: "SEARCH AGENT RUNTIME" },
  company: { num: "03", label: "COMPANY AGENT RUNTIME" },
  market: { num: "04", label: "MARKET AGENT RUNTIME" },
};

function EmptyState({
  onPick,
  selectedMode,
}: {
  onPick: (s: string) => void;
  selectedMode: string;
}) {
  const modeInfo = MODE_CONFIG[selectedMode] ?? {
    num: "01",
    label: `${selectedMode.toUpperCase()} AGENT RUNTIME`,
  };

  return (
    <div className="mx-auto max-w-2xl py-6 sm:py-12">
      <div className="rounded-2xl border border-line bg-surface/95 p-6 sm:p-10 shadow-2xl backdrop-blur-md">
        <div className="mx-auto max-w-lg text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2 px-3.5 py-1 text-[11px] font-mono tracking-wider text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
            <span>{`${modeInfo.num} // ${modeInfo.label}`}</span>
          </div>

          <h2 className="font-serif mt-6 text-3xl sm:text-4xl font-normal tracking-tight text-ink">
            What do you want to research?
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-[14px] text-muted leading-relaxed">
            Ask any strategic question. The agent plans multi-step tasks, searches & verifies live web sources, evaluates impact via Laya AI, and synthesizes a sourced dossier.
          </p>

          <div className="mx-auto mt-8 max-w-xl space-y-2.5 text-left">
            <div className="flex items-center justify-between px-1 font-mono text-[10.5px] uppercase tracking-wider text-muted">
              <span>Suggested Inquiries</span>
              <span>1-Click Launch</span>
            </div>
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => onPick(s)}
                className="group flex w-full items-center justify-between rounded-xl border border-line bg-surface-2/60 px-4 py-3.5 text-[14px] font-medium text-ink transition-all duration-200 hover:border-brand/40 hover:bg-surface-2 hover:text-brand active:scale-[0.99]"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-[11px] font-mono text-muted group-hover:border-brand/40 group-hover:bg-brand-50 group-hover:text-brand transition">
                    ▶
                  </span>
                  <span>{s}</span>
                </span>
                <span className="text-muted transition-transform duration-200 group-hover:translate-x-1 group-hover:text-brand">
                  <ArrowIcon />
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function StepIcon({ state }: { state: Step["state"] }) {
  if (state === "done") return (<span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-success-bg text-success"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg></span>);
  if (state === "error") return (<span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-danger-bg text-danger"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12" /></svg></span>);
  return (<span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand"><Spinner small /></span>);
}
function Spinner({ small }: { small?: boolean }) {
  const s = small ? 13 : 18;
  return (<svg className="animate-spin" width={s} height={s} viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" /><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>);
}
function SendIcon() { return (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z" /></svg>); }
function SearchIcon() { return (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>); }
function ArrowIcon() { return (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>); }
