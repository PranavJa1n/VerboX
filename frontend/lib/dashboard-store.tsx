'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import type {
  AgreementMetrics,
  Contradiction,
  DashboardActions,
  FeedRow,
  FleetRow,
  HitlCard,
  ProjectItem,
  StatKey,
  Stats,
  TopologyData,
  UserProfile,
} from './types';

interface State {
  authenticated: boolean | null;
  user: UserProfile | null;
  projects: ProjectItem[];
  selectedProject: string;
  latestRawApiKey: string | null;
  online: boolean;
  stats: Stats;
  feed: FeedRow[];
  fleets: FleetRow[];
  contradictions: Contradiction[];
  topology: TopologyData | null;
  selectedTraceId: string | null;
  hitl: HitlCard[];
  agreementMetrics: AgreementMetrics | null;
  reviewerDefault: string;
  lastUpdated: string | null;
}

interface RawReviewFlag {
  type?: string;
  severity?: number;
  reason?: string;
}

interface RawReviewVerdict {
  verdict_id?: string;
  verdict_type?: string;
  trace_id?: string;
  prompt_version?: string;
  evaluated_at?: string;
  agent_id?: string;
  tool_name?: string;
  arguments?: Record<string, unknown>;
  result?: Record<string, unknown> | null;
  flags?: RawReviewFlag[];
  span_context?: {
    agent_id?: string;
    tool_name?: string;
    arguments?: Record<string, unknown>;
    result?: Record<string, unknown> | null;
  } | null;
  human_label?: {
    reviewer_verdict?: string;
    correction_note?: string;
  } | null;
}

interface DashboardApiResponse {
  authenticated?: boolean;
  user?: UserProfile | null;
  projects?: ProjectItem[];
  online: boolean;
  pollIntervalMs?: number;
  reviewerDefault?: string;
  stats?: Stats;
  verdicts?: FeedRow[];
  trustScores?: FleetRow[];
  contradictions?: Contradiction[];
  topology?: TopologyData | null;
  reviewFeed?: RawReviewVerdict[];
  agreementMetrics?: AgreementMetrics | null;
}

type Action =
  | { type: 'sync'; payload: DashboardApiResponse }
  | { type: 'selectTrace'; traceId: string | null }
  | { type: 'selectProject'; project: string }
  | { type: 'addProject'; project: ProjectItem }
  | { type: 'setApiKey'; apiKey: string; prefix: string }
  | { type: 'bump'; key: StatKey; n: number }
  | { type: 'feed'; row: FeedRow }
  | { type: 'contradiction'; item: Contradiction }
  | { type: 'hitl'; item: HitlCard }
  | { type: 'label'; id: string; label: string; correctionNote?: string }
  | { type: 'resetStats' };

const FEED_LIMIT = 50;
const EMPTY_STATS: Stats = { blocks: 0, saved: 0, flags: 0, review: 0, pending: 0 };

const initialState: State = {
  authenticated: null,
  user: null,
  projects: [],
  selectedProject: 'all',
  latestRawApiKey: null,
  online: false,
  stats: EMPTY_STATS,
  feed: [],
  fleets: [],
  contradictions: [],
  topology: null,
  selectedTraceId: null,
  hitl: [],
  agreementMetrics: null,
  reviewerDefault: 'reviewer',
  lastUpdated: null,
};

function mapReviewItems(rawItems: RawReviewVerdict[], existing: HitlCard[]): HitlCard[] {
  const existingLabels = new Map(
    existing.filter((h) => h.label).map((h) => [h.id, { label: h.label, correctionNote: h.correctionNote }]),
  );

  return rawItems
    .filter((v) => v.verdict_id)
    .map((v) => {
      const id = v.verdict_id as string;
      const flags = v.flags ?? [];
      const topFlag = flags.reduce<RawReviewFlag>(
        (best, cur) => ((cur.severity ?? 0) > (best.severity ?? 0) ? cur : best),
        flags[0] ?? {},
      );
      const saved = existingLabels.get(id);
      const severity = topFlag.severity ?? 0;
      const confidence = Math.max(0, Math.min(100, Math.round((1 - severity * 0.35) * 100)));

      return {
        id,
        traceId: v.trace_id,
        verdictType: v.verdict_type || 'step',
        agentId: v.span_context?.agent_id || v.agent_id,
        toolName: v.span_context?.tool_name || v.tool_name,
        arguments: v.span_context?.arguments || v.arguments,
        result: v.span_context?.result !== undefined ? v.span_context.result : v.result,
        evaluatedAt: v.evaluated_at,
        flagType: topFlag.type || 'clean',
        promptVersion: v.prompt_version || 'v1',
        reasoning: topFlag.reason || 'No flags raised — step evaluated as clean.',
        confidence,
        label: v.human_label?.reviewer_verdict || saved?.label,
        correctionNote: v.human_label?.correction_note || saved?.correctionNote,
      };
    });
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'sync': {
      const p = action.payload;
      return {
        ...state,
        authenticated: p.authenticated ?? state.authenticated,
        user: p.user !== undefined ? p.user : state.user,
        projects: p.projects !== undefined ? p.projects : state.projects,
        online: p.online,
        reviewerDefault: p.user?.username || p.reviewerDefault || state.reviewerDefault,
        stats: p.stats ?? EMPTY_STATS,
        feed: p.verdicts ?? [],
        fleets: p.trustScores ?? [],
        contradictions: p.contradictions ?? [],
        topology: p.topology !== undefined ? p.topology : state.topology,
        hitl: mapReviewItems(p.reviewFeed ?? [], state.hitl),
        agreementMetrics: p.agreementMetrics ?? null,
        lastUpdated: new Date().toISOString().slice(11, 19) + ' UTC',
      };
    }
    case 'selectTrace':
      return { ...state, selectedTraceId: action.traceId };
    case 'selectProject':
      return { ...state, selectedProject: action.project, selectedTraceId: null };
    case 'addProject': {
      const exists = state.projects.some((p) => p.name === action.project.name);
      return {
        ...state,
        projects: exists ? state.projects : [...state.projects, action.project],
        selectedProject: action.project.name,
        selectedTraceId: null,
      };
    }
    case 'setApiKey':
      return {
        ...state,
        latestRawApiKey: action.apiKey,
        user: state.user ? { ...state.user, api_key_prefix: action.prefix } : state.user,
      };
    case 'bump':
      return { ...state, stats: { ...state.stats, [action.key]: state.stats[action.key] + action.n } };
    case 'feed':
      return { ...state, feed: [action.row, ...state.feed].slice(0, FEED_LIMIT) };
    case 'contradiction':
      return { ...state, contradictions: [action.item, ...state.contradictions] };
    case 'hitl':
      return { ...state, hitl: [action.item, ...state.hitl] };
    case 'label': {
      const target = state.hitl.find((h) => h.id === action.id);
      if (!target || target.label) return state;
      return {
        ...state,
        hitl: state.hitl.map((h) =>
          h.id === action.id ? { ...h, label: action.label, correctionNote: action.correctionNote } : h,
        ),
        stats: {
          ...state.stats,
          pending: Math.max(0, state.stats.pending - 1),
          review: Math.max(0, state.stats.review - 1),
        },
      };
    }
    case 'resetStats':
      return { ...state, stats: EMPTY_STATS };
    default:
      return state;
  }
}

const uid = () => Math.random().toString(36).slice(2, 10);

interface DashboardContextValue extends DashboardActions {
  state: State;
  loading: boolean;
  refresh(traceIdOverride?: string | null, projectOverride?: string): Promise<void>;
  selectTrace(traceId: string): Promise<void>;
  selectProject(project: string): Promise<void>;
  createProject(name: string): Promise<{ ok: boolean; project?: ProjectItem; error?: string }>;
  generateApiKey(): Promise<{ ok: boolean; api_key?: string; error?: string }>;
  logout(): Promise<void>;
  label(id: string, label: string): void;
  submitLabel(
    id: string,
    reviewerVerdict: 'agree' | 'disagree' | 'partially_correct',
    correctionNote?: string,
  ): Promise<{ ok: boolean; error?: string }>;
  resetStats(): void;
}

const DashboardContext = createContext<DashboardContextValue | null>(null);

export function DashboardProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [state, dispatch] = useReducer(reducer, initialState);
  const [loading, setLoading] = useState(true);
  const [pollMs, setPollMs] = useState(5000);
  const inFlight = useRef(false);

  const refresh = useCallback(async (traceIdOverride?: string | null, projectOverride?: string) => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const targetTrace = traceIdOverride !== undefined ? traceIdOverride : state.selectedTraceId;
      const targetProject = projectOverride !== undefined ? projectOverride : state.selectedProject;
      const params = new URLSearchParams();
      if (targetTrace) params.set('trace_id', targetTrace);
      if (targetProject && targetProject !== 'all') params.set('project', targetProject);
      const qs = params.toString();
      const url = qs ? `/api/verbox/dashboard?${qs}` : '/api/verbox/dashboard';
      const res = await fetch(url, { cache: 'no-store' });
      const data: DashboardApiResponse = await res.json();
      if (res.status === 401 || data.authenticated === false) {
        dispatch({ type: 'sync', payload: { authenticated: false, online: true, user: null } });
        router.replace('/login');
        return;
      }
      if (data.pollIntervalMs && data.pollIntervalMs >= 1000) {
        setPollMs(data.pollIntervalMs);
      }
      dispatch({ type: 'sync', payload: { ...data, authenticated: true } });
    } catch {
      dispatch({
        type: 'sync',
        payload: {
          online: false,
          stats: EMPTY_STATS,
          verdicts: [],
          trustScores: [],
          contradictions: [],
          reviewFeed: [],
          agreementMetrics: null,
        },
      });
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, [router, state.selectedProject, state.selectedTraceId]);

  const selectTrace = useCallback(
    async (traceId: string) => {
      dispatch({ type: 'selectTrace', traceId });
      await refresh(traceId);
    },
    [refresh],
  );

  const selectProject = useCallback(
    async (project: string) => {
      dispatch({ type: 'selectProject', project });
      await refresh(null, project);
    },
    [refresh],
  );

  const createProject = useCallback(
    async (name: string): Promise<{ ok: boolean; project?: ProjectItem; error?: string }> => {
      try {
        const res = await fetch('/api/verbox/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return { ok: false, error: data.detail || 'Failed to create project' };
        }
        const project: ProjectItem = { name: data.name, created_at: data.created_at };
        dispatch({ type: 'addProject', project });
        await refresh(null, project.name);
        return { ok: true, project };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
      }
    },
    [refresh],
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const timer = setInterval(() => {
      refresh();
    }, pollMs);
    return () => clearInterval(timer);
  }, [pollMs, refresh]);

  const generateApiKey = useCallback(async () => {
    try {
      const res = await fetch('/api/verbox/auth/api-key', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: data.detail || 'Failed to generate API key' };
      }
      dispatch({ type: 'setApiKey', apiKey: data.api_key, prefix: data.api_key_prefix });
      return { ok: true, api_key: data.api_key as string };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch('/api/verbox/auth/logout', { method: 'POST' });
    router.replace('/login');
  }, [router]);

  const submitLabel = useCallback(
    async (
      id: string,
      reviewerVerdict: 'agree' | 'disagree' | 'partially_correct',
      correctionNote = '',
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch('/api/verbox/feedback/label', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            verdict_id: id,
            reviewer_verdict: reviewerVerdict,
            correction_note: correctionNote,
          }),
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          return { ok: false, error: err.detail || 'Failed to submit label' };
        }

        dispatch({ type: 'label', id, label: reviewerVerdict, correctionNote });
        await refresh();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
      }
    },
    [refresh],
  );

  const actions = useMemo<DashboardActions & { label(id: string, label: string): void; resetStats(): void }>(
    () => ({
      bump: (key, n) => dispatch({ type: 'bump', key, n }),
      addFeedRow: (row) =>
        dispatch({
          type: 'feed',
          row: { ...row, id: uid(), time: new Date().toISOString().slice(11, 19) + ' UTC', isNew: true },
        }),
      addContradiction: (c) => dispatch({ type: 'contradiction', item: { ...c, isNew: true } }),
      addHitl: (h) => dispatch({ type: 'hitl', item: { ...h, isNew: true } }),
      label: (id, label) => dispatch({ type: 'label', id, label }),
      resetStats: () => dispatch({ type: 'resetStats' }),
    }),
    [],
  );

  const value = useMemo(
    () => ({ state, loading, refresh, selectTrace, selectProject, createProject, generateApiKey, logout, submitLabel, ...actions }),
    [state, loading, refresh, selectTrace, selectProject, createProject, generateApiKey, logout, submitLabel, actions],
  );

  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>;
}

export function useDashboard(): DashboardContextValue {
  const ctx = useContext(DashboardContext);
  if (!ctx) throw new Error('useDashboard must be used inside <DashboardProvider>');
  return ctx;
}
