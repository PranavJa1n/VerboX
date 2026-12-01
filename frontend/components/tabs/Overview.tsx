'use client';

import { useEffect, useState } from 'react';
import StatCard from '@/components/StatCard';
import { BADGES } from '@/lib/badges';
import { useDashboard } from '@/lib/dashboard-store';

function useGreeting() {
  const [g, setG] = useState('Welcome back');
  useEffect(() => {
    const h = new Date().getHours();
    setG(h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening');
  }, []);
  return g;
}

export default function Overview() {
  const { state, loading } = useDashboard();
  const { stats, fleets } = state;
  const greeting = useGreeting();
  const recent = state.feed.slice(0, 6);

  const totalClean = fleets.reduce((acc, f) => acc + f.clean, 0);
  const totalFlagged = fleets.reduce((acc, f) => acc + f.flagged, 0);
  const totalSteps = totalClean + totalFlagged;
  const overallTrust = totalSteps > 0 ? (totalClean / totalSteps).toFixed(2) : '—';

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div className="space-y-1 pt-2">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-charcoal capitalize">
          {greeting}, {state.reviewerDefault}
        </h1>
        <p className="text-sm text-charcoal-muted">
          Stay on top of your agents, monitor policy decisions, and track compliance.
        </p>
      </div>

      {/* Row 1: Trust Score + 2x2 Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 bg-cream-surface rounded-3xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-charcoal-muted">Fleet Trust Score</p>
            <span className="rounded-full bg-cream-warm px-3 py-1 text-[11px] font-medium text-charcoal-muted">
              {fleets.length} {fleets.length === 1 ? 'agent' : 'agents'}
            </span>
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-5xl font-semibold tracking-tight tabular-nums text-charcoal">{overallTrust}</span>
            <span className="text-[11px] text-charcoal-subtle">
              {totalSteps > 0 ? `${totalClean} clean / ${totalSteps} evaluated` : 'no evaluated steps yet'}
            </span>
          </div>

          <div className="bg-cream-warm rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-charcoal">Active agent fleets</p>
              <span
                className={
                  'flex items-center gap-1.5 text-[11px] font-medium ' +
                  (state.online ? 'text-sage' : 'text-terracotta')
                }
              >
                <span className={'w-1.5 h-1.5 rounded-full ' + (state.online ? 'bg-sage' : 'bg-terracotta')} />
                {state.online ? 'Live' : 'Offline'}
              </span>
            </div>

            {fleets.length === 0 ? (
              <p className="text-xs text-charcoal-subtle py-2">
                {loading ? 'Loading agent trust scores…' : 'No agent verdicts recorded yet.'}
              </p>
            ) : (
              <ul className="divide-y divide-cream-border">
                {fleets.map((f) => {
                  const trustNum = parseFloat(f.trust);
                  const flaggedCls =
                    f.flagged === 0
                      ? 'text-charcoal-subtle'
                      : trustNum < 0.7
                        ? 'text-terracotta font-medium'
                        : 'text-amber font-medium';
                  return (
                    <li key={f.agent} className="py-2.5 flex items-center justify-between gap-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-charcoal truncate">{f.agent}</p>
                        <p className="text-[11px] text-charcoal-subtle">
                          <span className="text-sage font-medium">{f.clean} clean</span> ·{' '}
                          <span className={flaggedCls}>{f.flagged} flagged</span>
                        </p>
                      </div>
                      <span className="text-sm font-semibold tabular-nums text-charcoal">{f.trust}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* 2 x 2 stats */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
          <StatCard
            accent
            label="Duplicates Prevented"
            value={stats.saved}
            footnote="Calls avoided via Redis dedup cache"
            flashOn={stats.saved}
          />
          <StatCard
            label="Flagged Verdicts"
            value={stats.blocks}
            footnote="Verdicts with policy or risk flags"
            flashOn={stats.blocks}
          />
          <StatCard
            label="Auditor Flags"
            value={stats.flags}
            footnote="Total LLM-as-a-Judge flags raised"
            flashOn={stats.flags}
          />
          <StatCard
            label="Pending Review"
            value={stats.review}
            suffix={<span className="text-xs font-medium text-amber">verdicts</span>}
            footnote="Awaiting human feedback label"
            flashOn={stats.review}
          />
        </div>
      </div>

      {/* Row 2: Recent Activities */}
      <section className="bg-cream-surface rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-charcoal">Recent Activities</h2>
          <span className="text-[11px] text-charcoal-subtle">
            {recent.length > 0 ? `Latest ${recent.length} flagged decisions` : 'No flagged decisions yet'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="bg-cream-warm text-[11px] text-charcoal-muted">
                {['Trace ID', 'Activity', 'Agent', 'Rule', 'Status', 'Time'].map((h, i, a) => (
                  <th
                    key={h}
                    className={
                      'py-2.5 px-4 font-medium whitespace-nowrap ' +
                      (i === 0 ? 'rounded-l-full ' : '') +
                      (i === a.length - 1 ? 'rounded-r-full' : '')
                    }
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-border">
              {recent.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 px-4 text-center text-xs text-charcoal-subtle">
                    {state.online
                      ? 'No flagged verdicts in MongoDB yet. Trigger a trace or use Live Demo.'
                      : 'Backend offline. Start FastAPI on BACKEND_URL to stream live verdicts.'}
                  </td>
                </tr>
              ) : (
                recent.map((r) => {
                  const b = BADGES[r.decision] ?? BADGES.blocked;
                  return (
                    <tr key={r.id} className={r.isNew ? 'flash' : ''}>
                      <td className="py-3 px-4 font-medium text-charcoal whitespace-nowrap">{r.trace}</td>
                      <td className="py-3 px-4 text-charcoal whitespace-nowrap">{r.tool}</td>
                      <td className="py-3 px-4 text-charcoal-muted whitespace-nowrap">{r.agent}</td>
                      <td className="py-3 px-4 text-charcoal-muted whitespace-nowrap">{r.rule}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={'inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ' + b.cls}>
                          {b.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-charcoal-subtle whitespace-nowrap">{r.time}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
