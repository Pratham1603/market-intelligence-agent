"use client";

import { useRef, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { streamResearch } from "@/lib/sse";
import { createRun, updateRunStatus, saveResult, type SourceLite, type RunResult } from "@/lib/firestore";
import type { RunStatus, SSEEvent, CostBreakdown, Decision } from "@/lib/types";
import { Markdown } from "./Markdown";
import { JevInspector, type JevDebug } from "./JevInspector";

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

export function ResearchView() {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [running, setRunning] = useState(false);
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

  const abortRef = useRef<AbortController | null>(null);
  const seqRef = useRef(0);
  const activeToolKey = useRef<string | null>(null);
  const refs = useRef<RunResult>({ answer: "", report: null, sources: [], evidence: [], decisions: [], plan: null, cost: null });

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
    try { runId = await createRun(user.uid, q); } catch (e) { console.error("createRun failed", e); }
    const idToken = await user.getIdToken().catch(() => null);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamResearch({ query: q, runId: runId ?? crypto.randomUUID(), idToken, signal: controller.signal, onEvent: (ev) => handleEvent(ev, runId, q) });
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
          if (runId && user) { saveResult(user.uid, runId, q, refs.current).catch(() => {}); updateRunStatus(runId, "complete").catch(() => {}); }
        }
        break;
      }
    }
  }

  const started = steps.length > 0 || answer.length > 0 || !!report;
  const summary = report?.executive_summary || answer;

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="border-b border-line bg-surface px-6 py-4">
        <form onSubmit={(e) => { e.preventDefault(); run(query); }} className="mx-auto flex max-w-3xl items-center gap-2">
          <div className="flex flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15">
            <SearchIcon />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ask anything about a company, product, or market…" className="flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-faint" />
          </div>
          <button type="submit" disabled={running || !query.trim()} className="brand-gradient flex h-10 w-11 items-center justify-center rounded-xl text-white shadow-sm transition hover:opacity-95 disabled:opacity-50" aria-label="Run research">
            {running ? <Spinner /> : <SendIcon />}
          </button>
        </form>
        <div className="mx-auto mt-3 flex max-w-3xl flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand"><Dot /> Deep Research</span>
          <span className="rounded-full border border-line px-3 py-1 text-xs font-medium text-muted">Web Search</span>
          <span className="rounded-full border border-line px-3 py-1 text-xs font-medium text-muted">Company Focus</span>
          <span className="rounded-full border border-line px-3 py-1 text-xs font-medium text-muted">Market Analysis</span>
        </div>
      </div>

      <div className="flex-1 overflow-auto px-6 py-6">
        {!started ? (
          <EmptyState onPick={(s) => { setQuery(s); run(s); }} />
        ) : (
          <div className="mx-auto grid max-w-[1700px] grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Left: live progress + Jev I/O */}
            <div className="rounded-2xl border border-line bg-surface p-5 lg:col-span-3">
              <h3 className="mb-4 text-sm font-semibold text-ink">Research progress</h3>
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

            {/* Center: the report */}
            <div className="lg:col-span-6 xl:col-span-5">
              <Card title="Final report">
                <ReportTab title={report?.title || activeQuery} decision={decision} summary={summary} keyChanges={report?.key_changes ?? []} actions={report?.recommended_actions ?? []} plan={plan} cost={cost} running={running} errorMsg={errorMsg} />
              </Card>
            </div>

            {/* Right: sources + evidence */}
            <div className="space-y-6 lg:col-span-3 xl:col-span-4">
              <Card title="Sources" count={sources.length}>
                <SourcesList sources={sources} running={running} />
              </Card>
              <Card title="Evidence" count={evidence.length}>
                <EvidenceTab evidence={evidence} contradictions={contradictions} running={running} />
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ReportTab({ title, decision, summary, keyChanges, actions, plan, cost, running, errorMsg }: {
  title: string; decision: Decision | null; summary: string; keyChanges: KeyChange[]; actions: string[]; plan: Plan | null; cost: CostBreakdown | null; running: boolean; errorMsg: string | null;
}) {
  return (
    <>
      <h2 className="text-xl font-semibold text-ink">{title}</h2>
      {errorMsg && <div className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{errorMsg}</div>}
      {decision && <DecisionCards d={decision} />}
      {plan && !decision && (
        <div className="mt-4 rounded-xl bg-brand-50/50 p-4">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand">Research plan</div>
          <div className="mb-2 flex flex-wrap gap-1.5">{plan.entities?.map((e) => <span key={e} className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-medium text-ink-soft">{e}</span>)}</div>
          <ol className="space-y-1 text-[13px] text-ink-soft">{plan.tasks?.map((t, i) => <li key={i} className="flex gap-2"><span className="text-faint">{i + 1}.</span><span><span className="font-medium text-brand">[{t.type}]</span> {t.description}</span></li>)}</ol>
        </div>
      )}
      {summary ? (
        <div className="mt-5">
          <div className="mb-1.5 text-sm font-semibold text-ink">Executive summary</div>
          <Markdown>{summary}</Markdown>
          {running && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-brand align-middle" />}
        </div>
      ) : running ? <div className="mt-5 text-muted">Researching…</div> : null}

      {keyChanges.length > 0 && (
        <div className="mt-6">
          <div className="mb-2 text-sm font-semibold text-ink">Key findings</div>
          <div className="space-y-3">
            {keyChanges.map((kc, i) => (
              <div key={i} className="rounded-xl border border-line p-4">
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
          <div className="mb-2 text-sm font-semibold text-ink">Recommended actions</div>
          <ul className="space-y-1.5">{actions.map((a, i) => <li key={i} className="flex gap-2 text-[14px] text-ink-soft"><span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />{a}</li>)}</ul>
        </div>
      )}
      {cost && (
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-surface-2 px-4 py-3 text-xs text-muted">
          <span className="font-medium text-ink-soft">Run cost</span>
          <span>OpenAI {cost.openai_input_tokens + cost.openai_output_tokens} tok · ${cost.openai_usd.toFixed(5)}</span>
          <span>Jev {cost.jev_input_tokens} tok · ${cost.jev_usd.toFixed(6)}</span>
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

function Card({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface">
      <div className="flex items-center gap-2 border-b border-line px-6 py-3.5">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        {count != null && count > 0 && (
          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand">{count}</span>
        )}
      </div>
      <div className="p-6">{children}</div>
    </section>
  );
}

function EmptyState({ onPick }: { onPick: (s: string) => void }) {
  return (
    <div className="mx-auto mt-10 max-w-2xl text-center">
      <div className="brand-gradient mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-sm"><SendIcon /></div>
      <h2 className="mt-5 text-2xl font-semibold text-ink">What do you want to research?</h2>
      <p className="mt-2 text-muted">Ask a question and watch the agent plan, research, verify evidence, decide, and report.</p>
      <div className="mt-8 space-y-2 text-left">
        {SUGGESTIONS.map((s) => (
          <button key={s} onClick={() => onPick(s)} className="flex w-full items-center justify-between rounded-xl border border-line bg-surface px-4 py-3 text-[14px] text-ink-soft transition hover:border-brand/40 hover:bg-brand-50/40">{s}<ArrowIcon /></button>
        ))}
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
function Dot() { return <span className="h-1.5 w-1.5 rounded-full bg-brand" />; }
