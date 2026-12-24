export type TabId = 'overview' | 'policy' | 'swarm' | 'hitl';

export interface ProjectItem {
  name: string;
  created_at?: string;
}

export interface UserProfile {
  is_admin: boolean;
  credits: number;
  policy_key_prefix?: string;
  username: string;
  email: string;
  api_key_prefix?: string | null;
}

export type Decision = 'blocked' | 'flagged' | 'clean' | 'cached';

export interface VerdictFlag {
  type: string;
  severity: number;
  reason: string;
}

export interface FeedRow {
  id: string;
  project: string;
  spanId?: string | null;
  evaluatedAt?: string | null;
  time: string;
  trace: string;
  agent: string;
  tool: string;
  rule: string;
  decision: Decision;
  severity: number;
  reason?: string;
  arguments?: Record<string, unknown>;
  result?: Record<string, unknown> | null;
  reasoningSnippet?: string | null;
  flags?: VerdictFlag[];
  judgeModel?: string;
  promptVersion?: string;
  verdictType?: string;
  isNew?: boolean;
}

export interface ContradictionClaim {
  agent_id: string;
  tool_name: string;
  reasoning_snippet?: string | null;
  result?: Record<string, unknown> | null;
}

export interface Contradiction {
  id: string;
  project: string;
  statements?: string[];
  verdictId?: string;
  traceId?: string;
  text: string;
  sim: string;
  severity?: number;
  judgeModel?: string;
  evaluatedAt?: string;
  claims?: ContradictionClaim[];
  isNew?: boolean;
}

export interface TopologyNode {
  agent: string;
  calls: number;
  flagged: number;
  tools: string[];
}

export interface TopologyEdge {
  from: string;
  to: string;
  tool: string;
}

export interface TopologyStep {
  span_id: string;
  parent_span_id?: string | null;
  start_time: string | null;
  end_time: string | null;
  audit: 'clean' | 'flagged' | 'unassessed';
  verdict_id?: string | null;
  flags: VerdictFlag[];
  agent: string;
  tool: string;
  arguments: Record<string, unknown>;
  result?: Record<string, unknown> | null;
  reasoning_snippet?: string | null;
  flagged: boolean;
  time: string;
}

export interface TopologyData {
  recent: { trace_id: string; project: string; tool: string; agent: string; last_start: string | null }[];
  active_project: string | null;
  truncated: boolean;
  traces: string[];
  active_trace_id: string | null;
  nodes: TopologyNode[];
  edges: TopologyEdge[];
  steps: TopologyStep[];
}

export interface Stats {
  blocks: number;
  saved: number;
  flags: number;
  review: number;
  pending: number;
}

export interface FleetRow {
  agent: string;
  clean: number;
  flagged: number;
  trust: string;
}

export interface AgreementMetrics {
  total: number;
  agree: number;
  disagree: number;
  partially_correct: number;
  agreement_rate_pct: number;
  by_version: Record<string, { total: number; agree: number; rate_pct: number }>;
}

export interface Approval {
  id: string;
  project: string;
  tool: string;
  agent: string;
  arguments: Record<string, unknown>;
  policy: string;
  reason: string;
  status: string;
  expires_at: string;
  note?: string;
}

export interface Review {
  verdict_id: string;
  trace_id: string;
  span_id?: string | null;
  project?: string;
  verdict_type: string;
  evaluated_at: string;
  flags: (VerdictFlag & { statements?: string[] })[];
  span_context?: { agent_id: string; tool_name: string; arguments: unknown; result: unknown };
  human_label?: { reviewer: string; reviewer_verdict: string; correction_note: string; reviewed_at: string };
}
