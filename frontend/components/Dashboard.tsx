'use client';

import { useCallback, useState } from 'react';
import { DashboardProvider, useDashboard } from '@/lib/dashboard-store';
import type { TabId } from '@/lib/types';
import ApiKeyModal from './ApiKeyModal';
import DemoModal from './DemoModal';
import Footer from './Footer';
import Header from './Header';
import Sidebar from './Sidebar';
import HitlQueue from './tabs/HitlQueue';
import Overview from './tabs/Overview';
import PolicyFeed from './tabs/PolicyFeed';
import SwarmTopology from './tabs/SwarmTopology';

function DashboardShell() {
  const { state } = useDashboard();
  const [tab, setTab] = useState<TabId>('overview');
  const [demoOpen, setDemoOpen] = useState(false);
  const [apiKeyOpen, setApiKeyOpen] = useState(false);
  const openDemo = useCallback(() => setDemoOpen(true), []);
  const closeDemo = useCallback(() => setDemoOpen(false), []);
  const openApiKey = useCallback(() => setApiKeyOpen(true), []);
  const closeApiKey = useCallback(() => setApiKeyOpen(false), []);

  if (state.authenticated === null || state.authenticated === false) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-charcoal-muted">
        Checking session…
      </div>
    );
  }

  return (
    <>
      <Header active={tab} onTabChange={setTab} onOpenDemo={openDemo} onOpenApiKey={openApiKey} />

      <div className="flex flex-1 gap-6 px-4 sm:px-6 lg:px-8 pb-8 pt-2 w-full max-w-[1600px] mx-auto">
        <Sidebar active={tab} onChange={setTab} />
        <main className="flex-1 min-w-0 space-y-6">
          {tab === 'overview' && <Overview />}
          {tab === 'policy' && <PolicyFeed onOpenDemo={openDemo} />}
          {tab === 'swarm' && <SwarmTopology />}
          {tab === 'hitl' && <HitlQueue />}
        </main>
      </div>

      <Footer />
      <DemoModal open={demoOpen} onClose={closeDemo} />
      <ApiKeyModal open={apiKeyOpen} onClose={closeApiKey} />
    </>
  );
}

export default function Dashboard() {
  return (
    <DashboardProvider>
      <DashboardShell />
    </DashboardProvider>
  );
}
