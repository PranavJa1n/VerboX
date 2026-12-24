'use client';

import ProjectSwitcher from './ProjectSwitcher';
import { BookOpen, Coins, KeyRound, LogOut, RefreshCw } from 'lucide-react';
import { useDashboard } from '@/lib/dashboard-store';
import type { TabId } from '@/lib/types';
import TabNav from './TabNav';
import ThemeToggle from './ThemeToggle';
import { Brand, docs } from './PublicNav';

export default function Header({
  active,
  onTabChange,
  onOpenApiKey,
}: {
  active: TabId;
  onTabChange: (tab: TabId) => void;
  onOpenApiKey: () => void;
}) {
  const { state, refresh, logout, loading } = useDashboard();

  return (
    <header className="bg-cream-surface border-b border-cream-border">
      <div className="w-[92%] max-w-[1320px] mx-auto py-4 space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0 max-w-full">
            <Brand />
            <ProjectSwitcher />
          </div>
          <div className="flex gap-2 items-center text-sm flex-wrap">
            <a href={docs} className="work-btn subtle">
              <BookOpen size={15} />
              Docs
            </a>
            <a href="/billing" className="work-btn subtle">
              <Coins size={15} />
              Billing · {state.user?.credits} credits
            </a>
            {state.user?.is_admin && (
              <a href="/admin" className="work-btn">
                Admin
              </a>
            )}
            <button onClick={onOpenApiKey} className="work-btn subtle">
              <KeyRound size={15} />
              API keys
            </button>
            <ThemeToggle />
            <button
              onClick={logout}
              className="p-2"
              aria-label="Log out"
              title={'Log out of ' + state.user?.username}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabNav active={active} onChange={onTabChange} />
          <button
            onClick={() => refresh()}
            disabled={loading}
            aria-label="Refresh dashboard"
            className="text-xs flex items-center gap-2 text-charcoal-muted"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            {loading ? 'Syncing…' : state.online ? 'Updated ' + state.lastUpdated : 'Offline'}
          </button>
        </div>
      </div>
    </header>
  );
}
