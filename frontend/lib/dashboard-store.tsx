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

function useWorkspace() {
  const [tab, setTab] = useState<TabId>('overview');
  const [selectedProject, selectProject] = useState('all');
  const [selectedTraceId, selectTrace] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [snapshot, setSnapshot] = useState<{ url: string; data: Data; updated: string }>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const sequence = useRef(0);
  const params = new URLSearchParams({ project: selectedProject, section: tab });
  if (tab === 'swarm' && selectedTraceId) params.set('trace_id', selectedTraceId);
  if (tab === 'hitl' && reviewed) params.set('reviewed', 'true');
  const url = 'dashboard?' + params;
  const refresh = useCallback(async () => {
    const request = ++sequence.current;
    setLoading(true);
    try {
      const data = await api<Data>(url);
      if (sequence.current === request) {
        setSnapshot({ url, data, updated: new Date().toLocaleTimeString() });
        setError('');
      }
    } catch (e) {
      if (sequence.current === request) setError(errorMessage(e));
    } finally {
      if (sequence.current === request) setLoading(false);
    }
  }, [url]);

  const interval = snapshot?.data.pollIntervalMs || 15000;
  useEffect(() => {
    void refresh();
    return () => {
      sequence.current++;
    };
  }, [refresh]);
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
    selectedTraceId,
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
    selectTrace,
    ready: snapshot?.url === url,
    selectProject(name: string) {
      selectTrace('');
      selectProject(name);
    },
    async createProject(name: string) {
      try {
        const project = await api<ProjectItem>('projects', { name });
        selectTrace('');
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
