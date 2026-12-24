'use client';

import { createContext, useContext, useEffect, useState, useCallback, useRef, type ReactNode } from 'react';
import type {
  AgreementMetrics,
  Approval,
  Contradiction,
  FeedRow,
  FleetRow,
  ProjectItem,
  Review,
  Stats,
  TabId,
  TopologyData,
  UserProfile,
} from './types';
import { api, errorMessage } from './api';

type Data = {
  user: UserProfile;
  project: string | null;
  recentProject: string | null;
  projects: ProjectItem[];
  stats: Stats;
  approvals: { items: Approval[]; history: Approval[]; pending: number };
  verdicts?: FeedRow[];
  trustScores?: FleetRow[];
  contradictions?: Contradiction[];
  topology?: TopologyData;
  reviewFeed?: Review[];
  agreementMetrics?: AgreementMetrics;
  pollIntervalMs: number;
};

type TraceSelection = { id: string; project?: string; span?: string | null };

function dashboardUrl(tab: TabId, project: string, trace: TraceSelection | undefined, reviewed: boolean) {
  const params = new URLSearchParams({ section: tab });
  if (project) params.set('project', project);
  if (tab === 'swarm' && trace) {
    params.set('trace_id', trace.id);
    if (project === 'all' && trace.project) params.set('trace_project', trace.project);
  }
  if (tab === 'hitl' && reviewed) params.set('reviewed', 'true');
  return 'dashboard?' + params;
}

function useWorkspace() {
  const [tab, setTab] = useState<TabId>('overview');
  const [selectedProject, selectProject] = useState('');
  const [selectedTrace, selectTrace] = useState<TraceSelection>();
  const [reviewed, setReviewed] = useState(false);
  // Keep unsent review notes in memory when a reviewer opens the linked trace.
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [snapshot, setSnapshot] = useState<{ url: string; data: Data; updated: string }>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const sequence = useRef(0);
  const url = dashboardUrl(tab, selectedProject, selectedTrace, reviewed);
  const ready = snapshot?.url === url;
  const refresh = useCallback(async () => {
    const request = ++sequence.current;
    setLoading(true);
    try {
      const data = await api<Data>(url);
      if (sequence.current === request) {
        // Pin the resolved project across tabs and polls. An empty workspace
        // keeps auto-selecting until the first real project arrives.
        const project = selectedProject || data.project || '';
        if (project !== selectedProject) selectProject(project);
        let trace = selectedTrace;
        if (tab === 'swarm' && data.topology?.active_trace_id && !trace?.project) {
          trace = {
            id: data.topology.active_trace_id,
            project: data.topology.active_project || project,
            span: trace?.span,
          };
          selectTrace(trace);
        }
        setSnapshot({
          url: dashboardUrl(tab, project, trace, reviewed),
          data,
          updated: new Date().toLocaleTimeString(),
        });
        setError('');
      }
    } catch (e) {
      if (sequence.current === request) setError(errorMessage(e));
    } finally {
      if (sequence.current === request) setLoading(false);
    }
  }, [url, selectedProject, tab, selectedTrace, reviewed]);

  const interval = snapshot?.data.pollIntervalMs || 15000;
  useEffect(() => {
    if (ready) {
      // Returning to the current snapshot may have cancelled another in-flight switch.
      setLoading(false);
      setError('');
    } else void refresh();
    return () => {
      sequence.current++;
    };
  }, [refresh, ready]);
  useEffect(() => {
    if (loading) return;
    const poll = () => {
      if (!document.hidden) void refresh();
    };
    const timer = window.setInterval(poll, interval);
    document.addEventListener('visibilitychange', poll);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [interval, loading, refresh]);

  const data = snapshot?.data;
  const state = {
    ...data,
    selectedProject,
    selectedTrace,
    online: !error,
    lastUpdated: snapshot?.updated,
    projects: data?.projects || [],
    feed: data?.verdicts || [],
    fleets: data?.trustScores || [],
    contradictions: data?.contradictions || [],
    topology: data?.topology,
    stats: data?.stats || { blocks: 0, saved: 0, flags: 0, pending: 0, review: 0 },
  };
  return {
    state,
    refresh,
    loading,
    error,
    tab,
    setTab,
    reviewed,
    setReviewed,
    notes,
    setNotes,
    openTrace(id: string, project?: string, span?: string | null) {
      selectTrace({ id, project, span });
      setTab('swarm');
    },
    ready,
    selectProject(name: string) {
      selectTrace(undefined);
      selectProject(name);
    },
    async createProject(name: string) {
      try {
        const project = await api<ProjectItem>('projects', { name });
        selectTrace(undefined);
        selectProject(project.name);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },
    async logout() {
      await api('auth/logout', {});
      location.replace('/');
    },
  };
}

const Context = createContext<ReturnType<typeof useWorkspace> | null>(null);

export function DashboardProvider({ children }: { children: ReactNode }) {
  return <Context.Provider value={useWorkspace()}>{children}</Context.Provider>;
}

export function useDashboard() {
  const context = useContext(Context);
  if (!context) throw new Error('Missing DashboardProvider');
  return context;
}
