// Firestore access helpers. The frontend owns ALL persistence (backend is stateless).
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  collection,
  addDoc,
  updateDoc,
  getDocs,
  deleteDoc,
  query,
  where,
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
export async function createRun(uid: string, query: string, mode: string = "deep"): Promise<string> {
  const ref = await addDoc(collection(db, "research_runs"), {
    user_id: uid,
    query,
    mode,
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
export async function saveResult(
  uid: string,
  runId: string,
  query: string,
  r: RunResult,
  mode: string = "deep"
): Promise<void> {
  const report = (r.report ?? {}) as Record<string, unknown>;
  await setDoc(doc(db, "reports", runId), {
    user_id: uid,
    run_id: runId,
    mode,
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

export interface ResearchRunDoc {
  id: string;
  user_id: string;
  query: string;
  mode?: string;
  status: RunStatus;
  created_at?: unknown;
  updated_at?: unknown;
}

export interface SavedReportDoc {
  id: string;
  user_id: string;
  run_id: string;
  mode?: string;
  title: string;
  executive_summary: string;
  key_changes: unknown[];
  recommended_actions: string[];
  plan: unknown;
  sources: SourceLite[];
  evidence: unknown[];
  decisions: unknown[];
  cost: unknown;
  created_at?: unknown;
}

function parseTimestamp(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === "object" && ts !== null) {
    const obj = ts as Record<string, unknown>;
    if (typeof obj.toMillis === "function") return (obj.toMillis as () => number)();
    if (typeof obj.toDate === "function") return (obj.toDate as () => Date)().getTime();
    if (typeof obj.seconds === "number") return obj.seconds * 1000;
  }
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === "number") return ts;
  return 0;
}

/** Fetch all research runs for the given user, sorted newest first. */
export async function getUserRuns(uid: string): Promise<ResearchRunDoc[]> {
  const q = query(collection(db, "research_runs"), where("user_id", "==", uid));
  const snap = await getDocs(q);
  const items: ResearchRunDoc[] = [];
  snap.forEach((d) => {
    items.push({ id: d.id, ...(d.data() as Omit<ResearchRunDoc, "id">) });
  });
  return items.sort((a, b) => parseTimestamp(b.created_at) - parseTimestamp(a.created_at));
}

/** Fetch all saved reports for the given user, sorted newest first. */
export async function getUserReports(uid: string): Promise<SavedReportDoc[]> {
  const q = query(collection(db, "reports"), where("user_id", "==", uid));
  const snap = await getDocs(q);
  const items: SavedReportDoc[] = [];
  snap.forEach((d) => {
    items.push({ id: d.id, ...(d.data() as Omit<SavedReportDoc, "id">) });
  });
  return items.sort((a, b) => parseTimestamp(b.created_at) - parseTimestamp(a.created_at));
}

/** Delete a research run by docId. */
export async function deleteRun(runId: string): Promise<void> {
  await deleteDoc(doc(db, "research_runs", runId));
}

/** Delete a saved report by docId. */
export async function deleteReport(reportId: string): Promise<void> {
  await deleteDoc(doc(db, "reports", reportId));
}

/** Batch delete all research runs for a user. */
export async function clearAllUserRuns(uid: string): Promise<number> {
  const runs = await getUserRuns(uid);
  await Promise.all(runs.map((r) => deleteRun(r.id)));
  return runs.length;
}

export interface UserPreferences {
  default_mode?: "deep" | "search" | "company" | "market";
  model_choice?: "gemini-1.5-flash" | "gemini-1.5-pro";
  temperature?: number;
  max_sources?: number;
  contradiction_detection?: boolean;
  min_impact_score?: number;
  atomic_extraction?: boolean;
  mosaic_enabled?: boolean;
}

/** Fetch user preferences from Firestore. */
export async function getUserPreferences(uid: string): Promise<UserPreferences | null> {
  const ref = doc(db, "users", uid);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const data = snap.data();
    return (data.preferences as UserPreferences) || null;
  }
  return null;
}

/** Update user preferences in Firestore. */
export async function updateUserPreferences(uid: string, prefs: Partial<UserPreferences>): Promise<void> {
  const ref = doc(db, "users", uid);
  await setDoc(ref, { preferences: prefs }, { merge: true });
}
