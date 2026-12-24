'use client';

import { useState } from 'react';
import { useDashboard } from '@/lib/dashboard-store';
import { api, errorMessage, utc } from '@/lib/api';
import { displayName, timestamp } from '@/lib/trace-view';
import { Identifiers, TraceLink } from '../TraceContext';

export default function HitlQueue() {
  const { state, reviewed, setReviewed, refresh, notes, setNotes } = useDashboard();
  const [submitting, setSubmitting] = useState('');
  const [error, setError] = useState('');
  const { approvals, stats, reviewFeed, agreementMetrics: metrics } = state;
  const requests = reviewed ? approvals?.history : approvals?.items;

  async function decide(id: string, choice: string, approval = false) {
    const note = (notes[id] || '').trim();
    if (!approval && choice !== 'agree' && !note) {
      setError('Add a correction before disagreeing with an audit.');
      return;
    }
    if (approval && choice === 'approved' && !confirm('Authorize one retry of this exact tool call?')) return;
    setSubmitting(id);
    setError('');
    try {
      if (approval) await api('approvals/' + id, { decision: choice, note });
      else await api('feedback/label', { verdict_id: id, reviewer_verdict: choice, correction_note: note });
      setNotes((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
      await refresh();
    } catch (e) {
      setError(errorMessage(e));
    }
    setSubmitting('');
  }

  function note(id: string, approval = false) {
    return (
      <textarea
        className="work-field"
        maxLength={approval ? 500 : 1000}
        aria-label={approval ? 'Decision note' : 'Correction note'}
        value={notes[id] || ''}
        onChange={(e) => setNotes({ ...notes, [id]: e.target.value })}
        placeholder={
          approval
            ? 'Optional decision note'
            : 'Explain corrections. Recent notes inform future audits of this tool in this project.'
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-4 items-center justify-between">
        <div>
          <h1 className="work-title">Review queue</h1>
          <p className="work-muted">
            {approvals?.pending} awaiting approval · {stats.review} flagged audits
            {!!metrics?.total && (
              <>
                {' '}
                · {metrics.agreement_rate_pct}% agreement across {metrics.total} reviewed{' '}
                {metrics.total === 1 ? 'audit' : 'audits'}
              </>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          {[false, true].map((done) => (
            <button
              key={String(done)}
              className={'work-btn ' + (reviewed === done ? '' : 'subtle')}
              onClick={() => {
                setReviewed(done);
                setError('');
              }}
            >
              {done ? 'Reviewed' : 'Pending'}
            </button>
          ))}
        </div>
      </div>
      {error && (
        <p role="alert" className="work-card">
          {error}
        </p>
      )}
      <h2 className="text-lg font-bold">Before execution</h2>
      {!requests?.length && (
        <p className="work-card">
          No {reviewed ? 'recent decisions' : 'tool calls waiting for approval'}. Use{' '}
          <code>action: review</code> in a project rule to pause a call.
        </p>
      )}
      {requests?.map((a) => (
        <article key={a.id} className="work-card space-y-4">
          <div className="work-muted">
            {a.project} · {a.agent} · {a.policy} · Expires {utc(a.expires_at)}
          </div>
          <h2>{a.tool}</h2>
          <p>{a.reason}</p>
          <pre>{JSON.stringify(a.arguments, null, 2)}</pre>
          {reviewed ? (
            <p>
              {a.status}
              {a.note && ' · ' + a.note}
            </p>
          ) : (
            <>
              <p>
                Approval permits one matching SDK retry before expiry. A waiting agent may resume immediately.
              </p>
              {note(a.id, true)}
              <div className="flex gap-2">
                <button
                  className="work-btn"
                  disabled={!!submitting}
                  onClick={() => decide(a.id, 'approved', true)}
                >
                  Approve once
                </button>
                <button
                  className="work-btn subtle"
                  disabled={!!submitting}
                  onClick={() => decide(a.id, 'rejected', true)}
                >
                  Reject
                </button>
              </div>
            </>
          )}
        </article>
      ))}
      <h2 className="text-lg font-bold">After execution</h2>
      {!reviewFeed?.length && (
        <p className="work-card">No {reviewed ? 'reviewed' : 'pending'} audits for this selection.</p>
      )}
      {reviewFeed?.map((v) => {
        const id = v.verdict_id,
          span = v.span_context;
        return (
          <article key={id} className="work-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <h2>
                  {span
                    ? displayName(span.tool_name, true)
                    : v.verdict_type === 'contradiction'
                      ? 'Conflicting claims'
                      : 'Tool audit'}
                </h2>
                <p className="work-muted">
                  {span && displayName(span.agent_id) + ' · '}
                  {v.project || 'default'} · {timestamp(v.evaluated_at)}
                </p>
              </div>
              <TraceLink trace={v.trace_id} project={v.project} span={v.span_id} />
            </div>
            {v.flags.map((f, i) => (
              <div key={i} className="rounded-lg bg-cream-warm p-4">
                <strong>
                  {f.type.replaceAll('_', ' ')} · Severity {Math.round(100 * f.severity)}%
                </strong>
                <p>{f.reason}</p>
                {f.statements?.map((s, j) => (
                  <blockquote className="pl-3 border-l-2 border-cream-borderDark mt-2" key={j}>
                    {s}
                  </blockquote>
                ))}
              </div>
            ))}
            <details>
              <summary className="cursor-pointer">{span ? 'Arguments, result and IDs' : 'Audit IDs'}</summary>
              {span && (
                <pre>
                  {JSON.stringify(
                    {
                      agent: span.agent_id,
                      tool: span.tool_name,
                      arguments: span.arguments,
                      result: span.result,
                    },
                    null,
                    2,
                  )}
                </pre>
              )}
              <Identifiers trace={v.trace_id} span={v.span_id} verdict={id} />
            </details>
            {v.human_label ? (
              <p>
                {v.human_label.reviewer} · {v.human_label.reviewer_verdict.replaceAll('_', ' ')} ·{' '}
                {v.human_label.correction_note}
              </p>
            ) : (
              <>
                {note(id)}
                <div className="flex flex-wrap gap-2">
                  {['agree', 'partially_correct', 'disagree'].map((choice) => (
                    <button
                      className={'work-btn capitalize ' + (choice === 'agree' ? '' : 'subtle')}
                      key={choice}
                      onClick={() => decide(id, choice)}
                      disabled={!!submitting}
                    >
                      {choice.charAt(0).toUpperCase() + choice.slice(1).replaceAll('_', ' ')}
                    </button>
                  ))}
                </div>
              </>
            )}
          </article>
        );
      })}
    </div>
  );
}
