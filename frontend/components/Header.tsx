'use client';

import { useState } from 'react';
import { BookOpen, Coins, KeyRound, LogOut, Plus, RefreshCw } from 'lucide-react';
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
  const { state, refresh, selectProject, createProject, logout, loading } = useDashboard();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  return (
    <header className="bg-cream-surface border-b border-cream-border">
      <div className="w-[92%] max-w-[1320px] mx-auto py-4 space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div className="flex items-center gap-4 flex-wrap">
            <Brand />
            <div className="relative flex gap-1 items-center project-switcher">
              <select
                className="work-field max-w-44"
                value={state.selectedProject}
                aria-label="Select project"
                onChange={(e) => selectProject(e.target.value)}
              >
                <option value="all">All projects</option>
                {state.projects.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
              <button
                title="Create project"
                aria-label="Create project"
                className="p-2"
                onClick={() => setOpen(!open)}
              >
                <Plus size={17} />
              </button>
              {open && (
                <form
                  className="absolute top-full mt-2 right-0 work-card shadow-lg w-64 z-10 space-y-3"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setBusy(true);
                    const result = await createProject(
                      String(new FormData(e.currentTarget).get('name')).trim(),
                    );
                    setBusy(false);
                    if (result.ok) setOpen(false);
                    setError(result.error || '');
                  }}
                >
                  <label>
                    Project name
                    <input
                      className="work-field"
                      required
                      name="name"
                      autoFocus
                      maxLength={60}
                      pattern="[a-zA-Z0-9_\-]+"
                    />
                  </label>
                  {error && <p role="alert">{error}</p>}
                  <button disabled={busy} className="work-btn">
                    Create project
                  </button>
                </form>
              )}
            </div>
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
