'use client';

import { useMemo, useState } from 'react';
import { BADGES } from '@/lib/badges';
import { useDashboard } from '@/lib/dashboard-store';
import type { FeedRow } from '@/lib/types';

export default function PolicyFeed({ onOpenDemo }: { onOpenDemo: () => void }) {
  const { state } = useDashboard();
  const [severityFilter, setSeverityFilter] = useState<'all' | '0.8' | '0.5'>('all');
  const [decisionFilter, setDecisionFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<FeedRow | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.feed.filter((r) => {
      if (severityFilter === '0.8' && r.severity <= 0.8) return false;
      if (severityFilter === '0.5' && r.severity <= 0.5) return false;
      if (decisionFilter !== 'all' && r.decision !== decisionFilter) return false;
      if (q) {
        const hay = `${r.trace} ${r.tool} ${r.agent} ${r.rule} ${r.reason || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.feed, severityFilter, decisionFilter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-cream-surface border border-cream-border p-4 rounded-[4px] shadow-sm">
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
          <span className="text-charcoal-muted font-medium">FILTER:</span>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'all' | '0.8' | '0.5')}
            className="bg-cream-warm border border-cream-border rounded-[4px] px-3 py-1.5 text-charcoal focus:outline-none font-medium"
          >
            <option value="all">All Severities</option>
            <option value="0.8">Critical (&gt;0.8)</option>
            <option value="0.5">Warning (&gt;0.5)</option>
          </select>
          <select
            value={decisionFilter}
            onChange={(e) => setDecisionFilter(e.target.value)}
            className="bg-cream-warm border border-cream-border rounded-[4px] px-3 py-1.5 text-charcoal focus:outline-none font-medium"
          >
            <option value="all">All Decisions</option>
            <option value="blocked">Blocked Only</option>
            <option value="halted">Halted Only</option>
            <option value="cached">Cache Hit</option>
            <option value="allowed">Allowed</option>
          </select>
        </div>
        <div className="flex items-center space-x-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search trace_id, agent, or tool..."
            className="bg-cream-warm border border-cream-border text-xs font-mono rounded-[4px] px-3.5 py-1.5 text-charcoal placeholder-charcoal-subtle focus:outline-none w-64"
          />
          <button
            type="button"
            onClick={onOpenDemo}
            className="bg-terracotta hover:bg-terracotta-hover text-white font-mono font-medium text-xs px-4 py-1.5 rounded-[4px] transition shadow-sm"
          >
            Simulate
          </button>
        </div>
      </div>

      <div className="bg-cream-surface border border-cream-border rounded-[4px] overflow-x-auto shadow-sm">
        <table className="w-full text-left text-xs font-mono">
          <thead>
            <tr className="bg-cream-warm border-b border-cream-border text-charcoal-muted">
              {['TIMESTAMP', 'TRACE ID', 'AGENT ID', 'TOOL NAME', 'POLICY RULE', 'DECISION', 'SEVERITY'].map((h) => (
                <th key={h} className="p-3.5 font-normal">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-cream-border text-charcoal">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-charcoal-subtle">
                  {state.feed.length === 0
                    ? state.online
                      ? 'No decisions recorded in MongoDB yet.'
                      : 'Backend offline. Start FastAPI to load verdicts.'
                    : 'No verdicts match the current filters.'}
                </td>
              </tr>
            ) : (
              filtered.map((r) => {
                const b = BADGES[r.decision] ?? BADGES.blocked;
                return (
                  <tr
                    key={r.id}
                    onClick={() => setSelected(r)}
                    title="Click to inspect full details"
                    className={'cursor-pointer hover:bg-cream-warm/70 transition-colors ' + (r.isNew ? 'flash' : '')}
                  >
                    <td className="p-3.5 text-charcoal-muted whitespace-nowrap">{r.time}</td>
                    <td className="p-3.5 text-terracotta font-medium whitespace-nowrap">{r.trace}</td>
                    <td className="p-3.5 font-medium whitespace-nowrap">{r.agent}</td>
                    <td className="p-3.5 whitespace-nowrap">{r.tool}</td>
                    <td className="p-3.5 text-charcoal-muted whitespace-nowrap">{r.rule}</td>
                    <td className="p-3.5 whitespace-nowrap">
                      <span className={'px-2 py-0.5 rounded-[4px] border font-semibold ' + b.cls}>{b.label}</span>
                    </td>
                    <td className={'p-3.5 font-semibold whitespace-nowrap ' + b.sev}>{r.severity.toFixed(2)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Click-to-inspect Detail Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm p-4 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-cream-surface border border-cream-border rounded-3xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-cream-border pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <span
                    className={
                      'px-2.5 py-0.5 rounded-full border text-[11px] font-mono font-semibold ' +
                      (BADGES[selected.decision] ?? BADGES.blocked).cls
                    }
                  >
                    {(BADGES[selected.decision] ?? BADGES.blocked).label}
                  </span>
                  <span className="font-mono text-xs text-charcoal-muted">ID: {selected.id}</span>
                </div>
                <h3 className="text-lg font-semibold text-charcoal">
                  {selected.agent} → <span className="font-mono text-terracotta">{selected.tool}</span>
                </h3>
                <p className="text-xs font-mono text-charcoal-subtle">
                  Trace: {selected.trace} · {selected.time} · Judge: {selected.judgeModel || 'tier1'} ({selected.promptVersion || 'v1'})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="w-8 h-8 rounded-full bg-cream-warm hover:bg-cream-border text-charcoal flex items-center justify-center shrink-0"
                aria-label="Close detail modal"
              >
                ✕
              </button>
            </div>

            {selected.reason && (
              <div className="bg-cream-warm rounded-2xl p-4 space-y-1">
                <p className="text-[11px] font-mono uppercase tracking-wider text-charcoal-muted">Decision Reason</p>
                <p className="text-sm text-charcoal">{selected.reason}</p>
              </div>
            )}

            {selected.reasoningSnippet && (
              <div className="bg-cream-warm rounded-2xl p-4 space-y-1">
                <p className="text-[11px] font-mono uppercase tracking-wider text-charcoal-muted">Agent Reasoning Snippet</p>
                <p className="text-sm text-charcoal">{selected.reasoningSnippet}</p>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <p className="text-[11px] font-mono uppercase tracking-wider text-charcoal-muted">Tool Arguments</p>
                <pre className="term rounded-2xl p-3.5 text-xs overflow-x-auto max-h-48">
                  {JSON.stringify(selected.arguments ?? {}, null, 2)}
                </pre>
              </div>
              <div className="space-y-1.5">
                <p className="text-[11px] font-mono uppercase tracking-wider text-charcoal-muted">Tool / Cached Result</p>
                <pre className="term rounded-2xl p-3.5 text-xs overflow-x-auto max-h-48">
                  {selected.result ? JSON.stringify(selected.result, null, 2) : 'No tool result (blocked before execution)'}
                </pre>
              </div>
            </div>

            {selected.flags && selected.flags.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-mono uppercase tracking-wider text-charcoal-muted">
                  All Raised Flags ({selected.flags.length})
                </p>
                <div className="space-y-2">
                  {selected.flags.map((f, idx) => (
                    <div key={idx} className="bg-cream-warm rounded-2xl p-3.5 flex items-start justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <span className="font-mono font-semibold text-terracotta">{f.type}</span>
                        <p className="text-charcoal">{f.reason}</p>
                      </div>
                      <span className="font-mono font-semibold text-charcoal-muted shrink-0">
                        sev {f.severity.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
