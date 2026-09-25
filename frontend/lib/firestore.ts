// Firestore access helpers. The frontend owns ALL persistence (backend is stateless).
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  collection,
  addDoc,
  updateDoc,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { db } from "./firebase";
import type { RunStatus } from "./types";

// --- users collection -----------------------------------------------------------------------

/**
 * Create the user's profile doc on first sign-in, and refresh lastLoginAt on every sign-in.
 * Stored at users/{uid}; this is where all user-related info lives.
 */
export async function ensureUserDoc(user: User): Promise<void> {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  const base = {
    uid: user.uid,
    email: user.email ?? null,
    display_name: user.displayName ?? null,
    photo_url: user.photoURL ?? null,
    providers: user.providerData.map((p) => p.providerId),
    last_login_at: serverTimestamp(),
  };
  if (snap.exists()) {
    await setDoc(ref, base, { merge: true });
  } else {
    await setDoc(ref, {
      ...base,
      created_at: serverTimestamp(),
      preferences: { default_mode: "deep_research" },
    });
  }
}

// --- research_runs + reports ----------------------------------------------------------------

/** Create a research_runs doc when a query starts. Returns its id. */
export async function createRun(uid: string, query: string): Promise<string> {
  const ref = await addDoc(collection(db, "research_runs"), {
    user_id: uid,
    query,
    status: "planning" as RunStatus,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  });
  return ref.id;
}

export async function updateRunStatus(runId: string, status: RunStatus): Promise<void> {
  await updateDoc(doc(db, "research_runs", runId), {
    status,
    updated_at: serverTimestamp(),
  });
}

export interface SourceLite {
  url?: string;
  title?: string | null;
  type?: string;
  description?: string | null;
}

export interface RunResult {
  answer: string;
  report: Record<string, unknown> | null;
  sources: SourceLite[];
  evidence: Record<string, unknown>[];
  decisions: Record<string, unknown>[];
  plan: Record<string, unknown> | null;
  cost: Record<string, unknown> | null;
}

/** Persist the full result of a run: report, evidence, decisions, sources, plan, cost. */
export async function saveResult(uid: string, runId: string, query: string, r: RunResult): Promise<void> {
  const report = (r.report ?? {}) as Record<string, unknown>;
  await setDoc(doc(db, "reports", runId), {
    user_id: uid,
    run_id: runId,
    title: (report.title as string) || query,
    executive_summary: (report.executive_summary as string) || r.answer,
    key_changes: report.key_changes ?? [],
    recommended_actions: report.recommended_actions ?? [],
    plan: r.plan ?? null,
    sources: r.sources ?? [],
    evidence: r.evidence ?? [],
    decisions: r.decisions ?? [],
    cost: r.cost ?? null,
    created_at: serverTimestamp(),
  });
}
