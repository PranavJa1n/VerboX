'use client';

import { useState } from 'react';
import { useDashboard } from '@/lib/dashboard-store';
import type { TabId } from '@/lib/types';
import TabNav from './TabNav';
import ThemeToggle from './ThemeToggle';

const circleBtn =
  'w-10 h-10 rounded-full bg-cream-surface text-charcoal-muted hover:text-charcoal flex items-center justify-center transition-colors';

interface Props {
  active: TabId;
  onTabChange: (t: TabId) => void;
  onOpenDemo: () => void;
  onOpenApiKey: () => void;
}

export default function Header({ active, onTabChange, onOpenDemo, onOpenApiKey }: Props) {
  const { state, refresh, selectProject, createProject, logout } = useDashboard();
  const [spinning, setSpinning] = useState(false);
  const [showNewProj, setShowNewProj] = useState(false);
  const [newProjName, setNewProjName] = useState('');
  const [projErr, setProjErr] = useState('');
  const [creatingProj, setCreatingProj] = useState(false);

  const handleRefresh = async () => {
    setSpinning(true);
    await refresh();
    setSpinning(false);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newProjName.trim();
    if (!trimmed) return;
    setCreatingProj(true);
    setProjErr('');
    const res = await createProject(trimmed);
    setCreatingProj(false);
    if (!res.ok) {
      setProjErr(res.error || 'Could not create project');
      return;
    }
    setNewProjName('');
    setShowNewProj(false);
  };

  const username = state.user?.username || state.reviewerDefault;

  return (
    <header className="sticky top-0 z-50 px-4 sm:px-6 lg:px-8 pt-4 pb-3 bg-cream/85 backdrop-blur">
      <div className="flex flex-wrap items-center justify-between gap-3 lg:flex-nowrap">
        {/* Brand + Project Switcher */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="bg-cream-surface rounded-full pl-1.5 pr-4 py-1.5 flex items-center gap-2.5">
            <img
              src="/logo.png"
              alt="VerboX"
              className="w-9 h-9 rounded-full object-contain bg-black p-1"
            />
            <span className="font-semibold text-[15px] tracking-tight text-charcoal">VerboX</span>
          </div>

          <div className="relative flex items-center gap-1.5 bg-cream-surface rounded-full px-3 py-1.5 border border-cream-border">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-charcoal-muted">Project</span>
            <select
              aria-label="Select project"
              value={state.selectedProject}
              onChange={(e) => selectProject(e.target.value)}
              className="bg-transparent text-[13px] font-semibold text-charcoal focus:outline-none cursor-pointer pr-1"
            >
              <option value="all">All Projects</option>
              {state.projects.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setProjErr('');
                setShowNewProj((v) => !v);
              }}
              className="ml-1 w-6 h-6 rounded-full bg-cream-warm hover:bg-terracotta hover:text-white text-charcoal text-[14px] font-bold flex items-center justify-center transition-colors"
              title="Create new project"
              aria-label="Create new project"
            >
              +
            </button>

            {showNewProj && (
              <form
                onSubmit={handleCreateProject}
                className="absolute left-0 top-full mt-2 w-72 rounded-2xl bg-cream-surface border border-cream-border shadow-lg p-3.5 z-50"
              >
                <p className="text-[12px] font-semibold text-charcoal mb-2">New Project</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newProjName}
                    onChange={(e) => setNewProjName(e.target.value)}
                    placeholder="e.g. pixos, troy"
                    className="flex-1 rounded-xl border border-cream-border bg-cream px-2.5 py-1.5 text-[12px] text-charcoal focus:outline-none focus:border-terracotta"
                    autoFocus
                  />
                  <button
                    type="submit"
                    disabled={creatingProj || !newProjName.trim()}
                    className="rounded-xl bg-terracotta hover:bg-terracotta-hover disabled:opacity-50 text-white px-3 py-1.5 text-[12px] font-semibold"
                  >
                    {creatingProj ? '...' : 'Add'}
                  </button>
                </div>
                {projErr && <p className="text-[11px] text-terracotta mt-1.5">{projErr}</p>}
                <p className="text-[11px] text-charcoal-muted mt-2">
                  In your codebase <code>.env</code>: <code>PROJECT_NAME=&quot;{newProjName.trim().toLowerCase() || 'pixos'}&quot;</code>
                </p>
              </form>
            )}
          </div>
        </div>

        {/* Center navigation */}
        <div className="order-last w-full flex justify-center lg:order-none lg:w-auto min-w-0">
          <TabNav active={active} onChange={onTabChange} />
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <span
            className={
              'hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold ' +
              (state.online ? 'bg-sage-light text-sage' : 'bg-terracotta-light text-terracotta')
            }
            title={state.lastUpdated ? `Last synced ${state.lastUpdated}` : 'Waiting for backend'}
          >
            <span className={'w-1.5 h-1.5 rounded-full ' + (state.online ? 'bg-sage' : 'bg-terracotta')} />
            {state.online ? 'Live' : 'Offline'}
          </span>

          <button
            type="button"
            onClick={handleRefresh}
            className={circleBtn}
            aria-label="Refresh dashboard"
            title="Refresh from backend"
          >
            <svg
              className={spinning ? 'animate-spin' : ''}
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <path d="M21 3v6h-6" />
            </svg>
          </button>

          <button
            type="button"
            onClick={onOpenApiKey}
            className="h-10 px-4 rounded-full bg-cream-surface hover:bg-cream-warm text-charcoal text-[13px] font-semibold border border-cream-border transition-colors"
          >
            API Key
          </button>

          <button
            type="button"
            onClick={onOpenDemo}
            className="h-10 px-4 rounded-full bg-terracotta hover:bg-terracotta-hover text-white text-[13px] font-semibold flex items-center gap-2 transition-colors"
            aria-haspopup="dialog"
          >
            <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" aria-hidden="true"><path d="M1 0.5v9l8-4.5z" /></svg>
            <span>Live Demo</span>
          </button>

          <ThemeToggle />

          <div className="hidden md:flex items-center gap-2.5 bg-cream-surface rounded-full pl-1.5 pr-3 py-1.5">
            <div className="w-8 h-8 rounded-full bg-charcoal text-cream-surface flex items-center justify-center text-[11px] font-semibold">
              {username.slice(0, 2).toUpperCase()}
            </div>
            <div className="leading-tight">
              <p className="text-[13px] font-semibold text-charcoal">{username}</p>
              <button
                type="button"
                onClick={logout}
                className="text-[11px] text-terracotta hover:underline"
              >
                Log out
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
