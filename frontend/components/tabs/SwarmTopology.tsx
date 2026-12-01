'use client';

import { useState } from 'react';
import { useDashboard } from '@/lib/dashboard-store';
import type { Contradiction } from '@/lib/types';

export default function SwarmTopology() {
  const { state, selectTrace } = useDashboard();
  const [selectedContradiction, setSelectedContradiction] = useState<Contradiction | null>(null);

  const topology = state.topology;
  const activeTrace = topology?.active_trace_id || 'no active trace';
  const nodes = topology?.nodes || [];
  const edges = topology?.edges || [];
  const steps = topology?.steps || [];

  return (
    <div className="space-y-6">
      {/* TOP: LangGraph Shared Thread Topology */}
      <section className="bg-cream-surface border border-cream-border rounded-[4px] p-6 space-y-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-xs font-mono uppercase tracking-wider text-charcoal font-semibold">
              LangGraph Shared Thread Topology (<span className="text-terracotta">{activeTrace}</span>)
            </h2>
            <p className="text-xs font-mono text-charcoal-muted">
              Shows cooperating agents, handoff sequence, and tool calls for the selected trace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {topology && topology.traces.length > 0 && (
              <select
                value={topology.active_trace_id || ''}
                onChange={(e) => selectTrace(e.target.value)}
                aria-label="Select trace ID"
                className="bg-cream-warm border border-cream-border rounded-[4px] px-3 py-1.5 text-xs font-mono text-charcoal focus:outline-none"
              >
                {topology.traces.map((tid) => (
                  <option key={tid} value={tid}>
                    {tid}
                  </option>
                ))}
              </select>
            )}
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
        </div>

        {/* Agent Nodes & Handoffs */}
        <div className="bg-cream-warm/60 border border-cream-border rounded-[4px] p-6 space-y-6">
          {nodes.length === 0 ? (
            <div className="min-h-40 flex items-center justify-center text-center font-mono text-xs text-charcoal-subtle">
              {state.online
                ? 'No trace spans recorded yet. Run an agent script or Live Demo to visualize the swarm.'
                : 'Backend offline. Start FastAPI to load swarm topology.'}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-center gap-4">
                {nodes.map((node, idx) => (
                  <div key={node.agent} className="flex items-center gap-4">
                    <div className="px-4 py-3 bg-cream-surface border border-cream-border rounded-2xl shadow-sm space-y-2 min-w-[190px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-charcoal">{node.agent}</span>
                        <span
                          className={
                            'text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold ' +
                            (node.flagged > 0
                              ? 'bg-terracotta-light text-terracotta'
                              : 'bg-sage-light text-sage')
                          }
                        >
                          {node.flagged > 0 ? `${node.flagged} flagged` : 'clean'}
                        </span>
                      </div>
                      <p className="text-[11px] font-mono text-charcoal-muted">
                        {node.calls} {node.calls === 1 ? 'call' : 'calls'}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {node.tools.map((t) => (
                          <span
                            key={t}
                            className="text-[10px] font-mono bg-cream-warm border border-cream-border px-2 py-0.5 rounded-full text-charcoal-muted"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                    {idx < nodes.length - 1 && (
                      <span className="text-terracotta font-mono font-bold text-lg">→</span>
                    )}
                  </div>
                ))}
              </div>

              {edges.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-mono text-charcoal-muted pt-2 border-t border-cream-border">
                  <span className="font-semibold text-charcoal">Handoffs:</span>
                  {edges.map((e, i) => (
                    <span key={i} className="bg-cream-surface border border-cream-border px-2.5 py-0.5 rounded-full">
                      {e.from} → {e.to} ({e.tool})
                    </span>
                  ))}
                </div>
              )}

              {/* Step timeline for active trace */}
              {steps.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-cream-border">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-charcoal-muted">
                    Execution Timeline ({steps.length} steps)
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {steps.map((s, idx) => (
                      <div
                        key={s.span_id || idx}
                        className="bg-cream-surface border border-cream-border rounded-xl p-3 font-mono text-xs flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-charcoal font-semibold truncate">
                            {idx + 1}. {s.agent} · <span className="text-terracotta">{s.tool}</span>
                          </p>
                          {s.reasoning_snippet && (
                            <p className="text-[11px] text-charcoal-muted line-clamp-2">{s.reasoning_snippet}</p>
                          )}
                        </div>
                        <span className="text-[10px] text-charcoal-subtle whitespace-nowrap">{s.time}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* BOTTOM: Contradiction Engine (clearly visible below topology, clickable cards) */}
      <section className="bg-cream-surface border border-cream-border rounded-[4px] p-6 space-y-4 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xs font-mono uppercase tracking-wider text-charcoal font-semibold">
              Contradiction Engine
            </h2>
            <p className="text-xs font-mono text-charcoal-muted mt-0.5">
              Click any contradiction card to inspect the conflicting agent claims and LLM reasoning.
            </p>
          </div>
          <span className="text-xs font-mono text-amber bg-amber-light px-3 py-1 rounded-full font-medium">
            {state.contradictions.length} {state.contradictions.length === 1 ? 'conflict' : 'conflicts'}
          </span>
        </div>

        {state.contradictions.length === 0 ? (
          <div className="p-5 bg-cream-warm border border-cream-border rounded-2xl space-y-1 font-mono text-xs">
            <div className="flex justify-between text-[11px]">
              <span className="text-sage font-semibold">Swarm Consistent</span>
              <span className="text-charcoal-muted">0 conflicts</span>
            </div>
            <p className="text-charcoal-muted text-[11px]">
              No multi-agent contradictions detected across completed traces yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
            {state.contradictions.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedContradiction(c)}
                className={
                  'text-left p-4 bg-cream-warm hover:bg-cream-border/60 border border-cream-border rounded-2xl space-y-2 transition-colors ' +
                  (c.isNew ? 'flash' : '')
                }
              >
                <div className="flex items-center justify-between text-[11px] gap-2">
                  <span className="text-amber font-semibold">{c.verdictId || c.id} Flag</span>
                  <div className="flex items-center gap-2">
                    {c.traceId && <span className="text-terracotta">{c.traceId}</span>}
                    <span className="text-charcoal-muted">Severity: {c.sim}</span>
                  </div>
                </div>
                <p className="text-charcoal text-xs leading-relaxed line-clamp-3">{c.text}</p>
                <p className="text-[11px] text-terracotta font-medium">Click to inspect full conflict →</p>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Contradiction Detail Modal */}
      {selectedContradiction && (
        <div
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm p-4 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelectedContradiction(null);
          }}
        >
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-cream-surface border border-cream-border rounded-3xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-cream-border pb-4">
              <div className="space-y-1">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-light text-amber text-[11px] font-mono font-semibold">
                  Contradiction · Severity {selectedContradiction.sim}
                </span>
                <h3 className="text-lg font-semibold text-charcoal">
                  Verdict {selectedContradiction.verdictId || selectedContradiction.id}
                </h3>
                <p className="text-xs font-mono text-charcoal-subtle">
                  Trace: {selectedContradiction.traceId || 'unknown'} · Judge: {selectedContradiction.judgeModel || 'gpt-4o'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedContradiction(null)}
                className="w-8 h-8 rounded-full bg-cream-warm hover:bg-cream-border text-charcoal flex items-center justify-center shrink-0"
                aria-label="Close contradiction modal"
              >
                ✕
              </button>
            </div>

            <div className="bg-cream-warm rounded-2xl p-4 space-y-1.5">
              <p className="text-[11px] font-mono uppercase tracking-wider text-charcoal-muted">
                Contradiction Reasoning
              </p>
              <p className="text-sm text-charcoal leading-relaxed">{selectedContradiction.text}</p>
            </div>

            {selectedContradiction.claims && selectedContradiction.claims.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-[11px] font-mono uppercase tracking-wider text-charcoal-muted">
                  Agent Claims &amp; Tool Outputs in Trace ({selectedContradiction.claims.length})
                </p>
                <div className="space-y-2.5">
                  {selectedContradiction.claims.map((claim, i) => (
                    <div key={i} className="bg-cream-warm rounded-2xl p-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between font-mono">
                        <span className="font-semibold text-charcoal">{claim.agent_id}</span>
                        <span className="text-terracotta">{claim.tool_name}</span>
                      </div>
                      {claim.reasoning_snippet && (
                        <p className="text-charcoal">{claim.reasoning_snippet}</p>
                      )}
                      {claim.result && (
                        <pre className="term rounded-xl p-3 text-[11px] overflow-x-auto">
                          {JSON.stringify(claim.result, null, 2)}
                        </pre>
                      )}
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
