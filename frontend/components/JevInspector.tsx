"use client";

import { useState } from "react";

export interface JevDebug {
  state?: string;
  questions?: Record<string, { kind: string; instructions?: string; criteria?: unknown }>;
  response?: {
    nouls?: Record<string, { noul: number }>;
    choices?: Record<string, { choice: string; confidence: number; probabilities: Record<string, number> }>;
    scores?: Record<string, { score: number; confidence: number; legend: Record<string, string> }>;
  };
  model?: string;
  request_id?: string;
}

// Shows the EXACT state + questions sent to Jev and its typed response — the raw contract.
export function JevInspector({ debug }: { debug: JevDebug }) {
  const [open, setOpen] = useState(false);
  if (!debug || (!debug.state && !debug.questions)) return null;

  return (
    <div className="mt-4 rounded-xl border border-line bg-surface-2/60">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <span className="flex items-center gap-2 text-[13px] font-semibold text-ink">
          <JevMark /> Laya decision I/O
          {debug.model && <span className="font-normal text-faint">· {debug.model}</span>}
        </span>
        <Chevron open={open} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-line p-4">
          <Block title="State sent to Laya">
            <pre className="whitespace-pre-wrap break-words text-[12px] leading-relaxed text-ink-soft">{debug.state}</pre>
          </Block>
          <Block title="Questions (typed primitives)">
            <Json value={debug.questions} />
          </Block>
          <Block title="Response (typed answers)">
            <Json value={debug.response} />
          </Block>
        </div>
      )}
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-faint">{title}</div>
      <div className="max-h-64 overflow-auto rounded-lg border border-line bg-canvas p-3">{children}</div>
    </div>
  );
}

function Json({ value }: { value: unknown }) {
  return (
    <pre className="whitespace-pre-wrap break-words font-mono text-[12px] leading-relaxed text-ink-soft">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`text-muted transition ${open ? "rotate-180" : ""}`}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
function JevMark() {
  return (
    <span className="flex h-5 w-5 items-center justify-center rounded-md bg-ink text-[10px] font-bold text-white">J</span>
  );
}
