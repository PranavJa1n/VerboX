'use client';

import { useDashboard } from '@/lib/dashboard-store';

const NODE = 'px-4 py-2.5 bg-cream-surface border border-cream-border rounded-[4px] text-charcoal font-medium shadow-sm';

export default function SwarmTopology() {
  const { state } = useDashboard();
  const latestTrace = state.feed[0]?.trace || 'no active trace';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 bg-cream-surface border border-cream-border rounded-[4px] p-6 space-y-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xs font-mono uppercase tracking-wider text-charcoal font-semibold">
            LangGraph Shared Thread Topology (<span className="text-terracotta">{latestTrace}</span>)
          </h2>
          <span
            className={
              'text-[11px] font-mono px-2.5 py-1 rounded-[4px] border font-medium whitespace-nowrap ' +
              (state.online
                ? 'text-sage bg-sage-light border-sage/30'
                : 'text-terracotta bg-terracotta-light border-terracotta/30')
            }
          >
            {state.online ? 'Redis + Mongo Connected' : 'Backend Offline'}
          </span>
        </div>
        <div className="bg-cream-warm/60 border border-cream-border rounded-[4px] min-h-64 flex items-center justify-center p-6 text-center">
          <div className="space-y-5 font-mono text-xs">
            <div className="flex flex-wrap items-center justify-center gap-3">
              {state.fleets.length > 0 ? (
                state.fleets.map((f, idx) => (
                  <div key={f.agent} className="flex items-center gap-3">
                    <div className={NODE}>
                      {f.agent} <span className="text-charcoal-subtle">({f.trust})</span>
                    </div>
                    {idx < state.fleets.length - 1 && <span className="text-terracotta font-bold">→</span>}
                  </div>
                ))
              ) : (
                <>
                  <div className={NODE}>Supervisor</div>
                  <span className="text-terracotta font-bold">→</span>
                  <div className={NODE}>Telemetry Analyst</div>
                  <span className="text-terracotta font-bold">→</span>
                  <div className={NODE}>Remediation Engineer</div>
                </>
              )}
            </div>
            <p className="text-charcoal-muted text-[11px]">
              Shared trace_id links all agent spans. Redis dedup cache prevents redundant tool calls across nodes.
            </p>
          </div>
        </div>
      </div>

      <div className="bg-cream-surface border border-cream-border rounded-[4px] p-6 flex flex-col justify-between space-y-6 shadow-sm">
        <div className="space-y-4">
          <h2 className="text-xs font-mono uppercase tracking-wider text-charcoal font-semibold">Contradiction Engine</h2>
          <div className="space-y-3 font-mono text-xs">
            {state.contradictions.length === 0 ? (
              <div className="p-3.5 bg-cream-warm border border-cream-border rounded-[4px] space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-sage font-semibold">Swarm Consistent</span>
                  <span className="text-charcoal-muted">0 conflicts</span>
                </div>
                <p className="text-charcoal-muted text-[11px]">
                  No multi-agent contradictions detected across completed traces yet.
                </p>
              </div>
            ) : (
              state.contradictions.map((c) => (
                <div
                  key={c.id}
                  className={'p-3.5 bg-cream-warm border border-cream-border rounded-[4px] space-y-1 ' + (c.isNew ? 'flash' : '')}
                >
                  <div className="flex justify-between text-[11px]">
                    <span className="text-amber font-semibold">{c.id} Flag</span>
                    <span className="text-charcoal-muted">Severity: {c.sim}</span>
                  </div>
                  <p className="text-charcoal-muted text-[11px]">{c.text}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
