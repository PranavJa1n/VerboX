'use client';

import { useState } from 'react';
import { useDashboard } from '@/lib/dashboard-store';
import { useFlash } from '@/lib/use-flash';

export default function HitlQueue() {
  const { state, submitLabel } = useDashboard();
  const pendingFlash = useFlash(state.stats.pending);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLabel = async (id: string, verdict: 'agree' | 'disagree' | 'partially_correct') => {
    setSubmittingId(id);
    setErrorMsg(null);
    const res = await submitLabel(id, verdict, notes[id] || '');
    if (!res.ok) {
      setErrorMsg(res.error || 'Failed to submit label');
    }
    setSubmittingId(null);
  };

  return (
    <div className="bg-cream-surface border border-cream-border rounded-[4px] p-6 space-y-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between border-b border-cream-border pb-4 gap-4">
        <div>
          <h2 className="text-xs font-mono uppercase tracking-wider text-charcoal font-semibold">
            Human-in-the-Loop Verdict Validation
          </h2>
          <p className="text-xs font-mono text-charcoal-muted mt-1">
            Audit Tier 2 LLM Judge verdicts and record ground-truth labels to MongoDB (reviewer: {state.reviewerDefault}).
          </p>
        </div>
        <div className="flex items-center gap-2">
          {state.agreementMetrics && state.agreementMetrics.total > 0 && (
            <span className="text-xs font-mono text-sage bg-sage-light px-3 py-1 rounded-[4px] border border-sage/30 font-medium whitespace-nowrap">
              Agreement: {state.agreementMetrics.agreement_rate_pct}% ({state.agreementMetrics.total} labeled)
            </span>
          )}
          <span
            className={
              'text-xs font-mono text-amber bg-amber-light px-3 py-1 rounded-[4px] border border-amber/30 font-medium whitespace-nowrap ' +
              (pendingFlash ? 'flash' : '')
            }
          >
            {state.stats.pending} Pending Labels
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="text-xs font-mono text-terracotta bg-terracotta-light border border-terracotta/30 rounded-[4px] px-4 py-2.5">
          {errorMsg}
        </div>
      )}

      {state.hitl.length === 0 ? (
        <div className="p-8 text-center text-xs font-mono text-charcoal-subtle bg-cream-warm rounded-[4px] border border-cream-border">
          {state.online
            ? 'No verdicts in MongoDB yet. Run a trace or Live Demo to generate verdicts for review.'
            : 'Backend offline. Start FastAPI to load verdicts for review.'}
        </div>
      ) : (
        <div className="space-y-4">
          {state.hitl.map((h) => {
            const isBusy = submittingId === h.id;
            const timeLabel = h.evaluatedAt ? String(h.evaluatedAt).slice(0, 19).replace('T', ' ') + ' UTC' : '';
            return (
              <div
                key={h.id}
                className={'bg-cream-warm border border-cream-border rounded-[4px] p-5 space-y-4 ' + (h.isNew ? 'flash' : '')}
              >
                <div className="flex flex-wrap items-center justify-between font-mono text-xs gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-terracotta font-semibold">Verdict ID: {h.id}</span>
                    {h.flagType && (
                      <span className="px-2 py-0.5 rounded-[4px] bg-cream-surface border border-cream-border text-charcoal font-medium">
                        {h.flagType}
                      </span>
                    )}
                    {h.verdictType && (
                      <span className="px-2 py-0.5 rounded-[4px] bg-cream-surface border border-cream-border text-charcoal-muted">
                        {h.verdictType}
                      </span>
                    )}
                    {h.promptVersion && (
                      <span className="text-charcoal-subtle">prompt {h.promptVersion}</span>
                    )}
                  </div>
                  <span className="text-charcoal-muted">Confidence: {h.confidence}%</span>
                </div>

                {/* Agent, Tool, Trace metadata */}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-mono bg-cream-surface px-3.5 py-2.5 rounded-xl border border-cream-border">
                  {h.agentId ? (
                    <span>
                      <span className="text-charcoal-subtle">Agent: </span>
                      <span className="text-charcoal font-semibold">{h.agentId}</span>
                    </span>
                  ) : h.verdictType === 'contradiction' ? (
                    <span className="text-amber font-semibold">Multi-Agent Swarm Contradiction</span>
                  ) : null}
                  {h.toolName && (
                    <span>
                      <span className="text-charcoal-subtle">Tool: </span>
                      <span className="text-terracotta font-semibold">{h.toolName}</span>
                    </span>
                  )}
                  {h.traceId && (
                    <span>
                      <span className="text-charcoal-subtle">Trace: </span>
                      <span className="text-charcoal-muted">{h.traceId}</span>
                    </span>
                  )}
                  {timeLabel && <span className="text-charcoal-subtle ml-auto">{timeLabel}</span>}
                </div>

                {/* Arguments & Result preview when available */}
                {(h.arguments || h.result) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] font-mono">
                    {h.arguments && (
                      <div className="bg-cream-surface border border-cream-border rounded-xl p-3 space-y-1">
                        <span className="text-charcoal-subtle uppercase tracking-wider">Arguments</span>
                        <pre className="text-charcoal overflow-x-auto">{JSON.stringify(h.arguments, null, 2)}</pre>
                      </div>
                    )}
                    {h.result && (
                      <div className="bg-cream-surface border border-cream-border rounded-xl p-3 space-y-1">
                        <span className="text-charcoal-subtle uppercase tracking-wider">Tool Result</span>
                        <pre className="text-charcoal overflow-x-auto">{JSON.stringify(h.result, null, 2)}</pre>
                      </div>
                    )}
                  </div>
                )}

                <p className="text-xs font-mono text-charcoal bg-cream-surface p-3.5 rounded-[4px] border border-cream-border">
                  Reasoning: &quot;{h.reasoning}&quot;
                </p>

                {h.label ? (
                  <div className="font-mono text-xs space-y-1">
                    <span className="text-sage font-medium block">
                      ✓ Labeled &quot;{h.label}&quot; — saved to MongoDB human_labels
                    </span>
                    {h.correctionNote && (
                      <span className="text-charcoal-muted block">Note: &quot;{h.correctionNote}&quot;</span>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={notes[h.id] || ''}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [h.id]: e.target.value }))}
                      placeholder="Optional correction note (e.g. pre-approved by ticket #123)..."
                      disabled={isBusy}
                      className="w-full bg-cream-surface border border-cream-border text-xs font-mono rounded-[4px] px-3.5 py-2 text-charcoal placeholder-charcoal-subtle focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleLabel(h.id, 'agree')}
                        className="px-4 py-1.5 rounded-[4px] bg-sage-light text-sage border border-sage/30 hover:bg-sage/10 transition font-medium disabled:opacity-50"
                      >
                        Agree
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleLabel(h.id, 'disagree')}
                        className="px-4 py-1.5 rounded-[4px] bg-terracotta-light text-terracotta border border-terracotta/30 hover:bg-terracotta/10 transition font-medium disabled:opacity-50"
                      >
                        Disagree
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleLabel(h.id, 'partially_correct')}
                        className="px-4 py-1.5 rounded-[4px] bg-cream-surface text-charcoal-muted border border-cream-border hover:bg-cream-warm transition disabled:opacity-50"
                      >
                        Partially Correct
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
