export type TabId = 'overview' | 'policy' | 'swarm' | 'hitl';

export interface ProjectItem {
  name: string;
  created_at?: string;
}

export interface UserProfile {
  username: string;
  email: string;
  api_key_prefix?: string | null;
}

export type Decision = 'blocked' | 'failsafe' | 'halted' | 'paused' | 'cached' | 'allowed';

export interface VerdictFlag {
  type: string;
  severity: number;
  reason: string;
}

export interface FeedRow {
  id: string;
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
  agent: string;
  tool: string;
  arguments: Record<string, unknown>;
  result?: Record<string, unknown> | null;
  reasoning_snippet?: string | null;
  flagged: boolean;
  time: string;
}

export interface TopologyData {
  traces: string[];
  active_trace_id: string | null;
  nodes: TopologyNode[];
  edges: TopologyEdge[];
  steps: TopologyStep[];
}

export interface HitlCard {
  id: string;
  traceId?: string;
  verdictType?: string;
  agentId?: string;
  toolName?: string;
  arguments?: Record<string, unknown>;
  result?: Record<string, unknown> | null;
  evaluatedAt?: string;
  flagType?: string;
  promptVersion?: string;
  reasoning: string;
  confidence: number;
  label?: string;
  correctionNote?: string;
  isNew?: boolean;
}

export interface Stats {
  blocks: number;
  saved: number;
  flags: number;
  review: number;
  pending: number;
}
export type StatKey = keyof Stats;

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

export type StageId = 'agent' | 'sdk' | 'tier1' | 'cache' | 'stream' | 'tier2' | 'hitl' | 'ui';
export type LogKind = 'info' | 'ok' | 'warn' | 'block' | 'sys';

export interface DashboardActions {
  bump(key: StatKey, n: number): void;
  addFeedRow(row: Omit<FeedRow, 'id' | 'time' | 'isNew'>): void;
  addContradiction(c: { id: string; text: string; sim: string }): void;
  addHitl(h: { id: string; reasoning: string; confidence: number }): void;
}

export interface ScenarioCtx {
  trace: string;
  cid: string;
  vid: string;
}

export interface ScenarioStep {
  stage: StageId;
  tag: string;
  kind: LogKind;
  text: string;
  fx?: (ctx: ScenarioCtx, api: DashboardActions) => void;
}

export interface Scenario {
  title: string;
  fix: string;
  flaw: string;
  steps: ScenarioStep[];
}
