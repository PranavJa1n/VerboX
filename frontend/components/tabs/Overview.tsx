'use client';

import { ArrowRight, BookOpen, KeyRound } from 'lucide-react';
import { BADGES } from '@/lib/badges';
import { useDashboard } from '@/lib/dashboard-store';
import { docs } from '../PublicNav';

export default function Overview({ onKeys }: { onKeys: () => void }) {
  const { state, setTab } = useDashboard();
  const { stats, fleets, user, feed, approvals } = state;
  const waiting = (approvals?.pending || 0) + stats.review;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-4 justify-between items-center">
        <div>
          <h1 className="work-title">Workspace overview</h1>
          <p className="work-muted">
            {user?.username}
            {state.selectedProject &&
              ' · ' + (state.selectedProject === 'all' ? 'All projects' : state.selectedProject)}
          </p>
        </div>
        {waiting > 0 && (
          <button className="work-btn" onClick={() => setTab('hitl')}>
            Review {waiting} {waiting === 1 ? 'item' : 'items'} <ArrowRight size={15} />
          </button>
        )}
      </div>
      {user && user.credits <= 5 && (
        <a href="/billing" className="work-card block">
          {user.credits} audit credits left. Request more in Billing. Policy checks stay active.
        </a>
      )}
      {!feed.length && !waiting && (
        <section className="work-card space-y-4">
          <h2>Connect your first agent</h2>
          <p>
            Install <code>verbox</code>, set <code>VERBOX_KEY</code> and <code>PROJECT_NAME</code>, then wrap
            a tool with <code>@guard</code> and <code>@trace</code>. Push a policy for each tool with a
            separate policy key. Unconfigured tools are blocked.
          </p>
          <div className="flex flex-wrap gap-3">
            <button className="work-btn" onClick={onKeys}>
              <KeyRound size={15} />
              Manage keys
            </button>
            <a className="work-btn subtle" href={docs}>
              <BookOpen size={15} />
              SDK quickstart
            </a>
          </div>
        </section>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ['Policy blocks', stats.blocks, 'Stopped before execution'],
          ['Cache hits', stats.saved, 'Repeated reads avoided'],
          ['Audit flags', stats.flags, 'Findings after execution'],
          ['Needs review', waiting, (approvals?.pending || 0) + ' approvals · ' + stats.review + ' audits'],
        ].map(([label, count, desc]) => (
          <div key={label} className="work-card">
            <span className="font-semibold">{label}</span>
            <strong className="block text-4xl tracking-tight py-3">{count}</strong>
            <span className="work-muted">{desc}</span>
          </div>
        ))}
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        <section className="work-card lg:col-span-2">
          <div className="flex justify-between items-center mb-4">
            <h2>Recent decisions</h2>
            <button onClick={() => setTab('policy')} className="inline-flex items-center gap-2 text-sm">
              View feed <ArrowRight size={14} />
            </button>
          </div>
          {!feed.length && <p>No decisions recorded for this selection.</p>}
          {feed.slice(0, 7).map((r) => (
            <div key={r.id} className="work-row">
              <div className="min-w-0">
                <strong className="block truncate">{r.tool}</strong>
                <span className="work-muted">
                  {r.agent} · {r.time}
                </span>
              </div>
              <span className={'rounded-full text-xs font-bold px-3 py-1 shrink-0 ' + BADGES[r.decision].cls}>
                {BADGES[r.decision].label}
              </span>
            </div>
          ))}
        </section>
        <section className="work-card">
          <h2>Agent audits</h2>
          <p className="mb-4">Share of calls with no flags</p>
          {!fleets.length && <p>No audits yet.</p>}
          {fleets.map((f) => (
            <div className="work-row" key={f.agent}>
              <div className="min-w-0">
                <strong className="block truncate">{f.agent}</strong>
                <span className="work-muted">
                  {f.clean} clean · {f.flagged} flagged
                </span>
              </div>
              <strong>{Math.round(Number(f.trust) * 100)}%</strong>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
