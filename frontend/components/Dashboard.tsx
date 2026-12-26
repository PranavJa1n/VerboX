'use client';

import { useState } from 'react';
import { DashboardProvider, useDashboard } from '@/lib/dashboard-store';
import ApiKeyModal from './ApiKeyModal';
import Footer from './Footer';
import PortalActivity from './PortalActivity';
import TermsGate from './TermsGate';
import Header from './Header';
import HitlQueue from './tabs/HitlQueue';
import Overview from './tabs/Overview';
import PolicyFeed from './tabs/PolicyFeed';
import SwarmTopology from './tabs/SwarmTopology';

function DashboardShell() {
  const { state, ready, tab, setTab, error, refresh } = useDashboard();
  const switchingTrace = tab === 'swarm' && state.topology && state.project === state.selectedProject;
  const [keysOpen, setKeysOpen] = useState(false);
  return (
    <>
      {state.user && <Header active={tab} onTabChange={setTab} onOpenApiKey={() => setKeysOpen(true)} />}
      {state.user && <PortalActivity />}
      <TermsGate />
      <main className="flex-1 w-[92%] max-w-[1320px] mx-auto min-w-0 py-7 space-y-5">
        {error && (
          <div role="alert" className="work-card text-sm">
            {error} {ready && 'Showing the last successful update.'}{' '}
            <button onClick={() => refresh()} className="underline">
              Retry
            </button>
          </div>
        )}
        {!ready && !switchingTrace && !error && (
          <p className="py-16 text-center text-sm text-charcoal-muted">Loading workspace…</p>
        )}
        {(ready || switchingTrace) && (
          <>
            {tab === 'overview' && <Overview onKeys={() => setKeysOpen(true)} />}
            {tab === 'policy' && <PolicyFeed />}
            {tab === 'swarm' && <SwarmTopology />}
            {tab === 'hitl' && <HitlQueue />}
          </>
        )}
      </main>
      <Footer />
      {keysOpen && <ApiKeyModal onClose={() => setKeysOpen(false)} />}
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
