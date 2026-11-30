// TypeScript mirror of backend/app/schemas.py. Keep the two in sync.

export type RunStatus =
  | "planning"
  | "researching"
  | "validating"
  | "deciding"
  | "synthesizing"
  | "complete"
  | "error";

export type ImpactLevel = "high" | "medium" | "low" | "monitor";

// Typed SSE envelope streamed from the FastAPI backend.
export interface SSEEvent {
  type: "status" | "node" | "token" | "data" | "error" | "done";
  node?: string;
  status?: RunStatus;
  payload: Record<string, unknown>;
}

export interface Source {
  id: string;
  user_id: string;
  run_id: string;
  url: string;
  title?: string;
  type?: string;
  company_id?: string;
  metadata?: Record<string, unknown>;
}

export interface Document {
  id: string;
  user_id: string;
  run_id: string;
  url: string;
  title?: string;
  content: string;
  source_id?: string;
}

export interface Evidence {
  id: string;
  user_id: string;
  run_id: string;
  claim: string;
  source_url: string;
  source_type?: string;
  entity?: string;
  topic?: string;
  excerpt?: string;
  published_at?: string;
  reliability_score?: number;
}

export interface Decision {
  id: string;
  is_real_change?: number; // Noul 0..1
  change_type?: string; // Choice label
  change_type_probabilities?: Record<string, number>;
  change_type_confidence?: number;
  impact_score?: number; // normalized 0..100
  impact_label?: string;
  impact_confidence?: number;
  recommended_action?: string;
  extra?: Record<string, { kind: string; value: unknown; confidence?: number }>;
}

export interface CostBreakdown {
  gemini_input_tokens?: number;
  gemini_output_tokens?: number;
  openai_input_tokens: number;
  openai_output_tokens: number;
  laya_input_tokens?: number;
  laya_output_tokens?: number;
  jev_input_tokens: number;
  jev_output_tokens: number;
  gemini_usd?: number;
  openai_usd: number;
  laya_usd?: number;
  jev_usd: number;
  total_usd: number;
}

export interface ReportKeyChange {
  title: string;
  bullets: string[];
  impact: ImpactLevel;
  quote?: string;
  quote_attribution?: string;
}

export interface Report {
  id: string;
  user_id: string;
  run_id: string;
  title: string;
  executive_summary: string;
  key_changes: ReportKeyChange[];
  recommended_actions: string[];
  created_at?: number;
}

export interface ResearchRun {
  id: string;
  user_id: string;
  query: string;
  status: RunStatus;
  created_at: number;
  updated_at: number;
}
