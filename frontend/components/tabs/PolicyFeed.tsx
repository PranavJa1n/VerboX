'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import { useDashboard } from '@/lib/dashboard-store';
import type { FeedRow } from '@/lib/types';
import { displayName, timestamp } from '@/lib/trace-view';
import { utc } from '@/lib/api';
import { Identifiers, Payload, TraceLink } from '../TraceContext';
import s from './Decisions.module.css';

const names = { blocked: 'Blocked', flagged: 'Flagged', cached: 'Cache hit', clean: 'Clean' };
function Outcome({ row }: { row: FeedRow }) {
  return (
    <span className={s.outcome} data-status={row.decision}>
      {names[row.decision]}
    </span>
  );
}
function TraceAction({ row }: { row: FeedRow }) {
  if (row.verdictType === 'guardrail')
    return <span className={s.muted}>{row.decision === 'cached' ? 'Cache lookup' : 'Policy check'}</span>;
  return <TraceLink trace={row.trace} span={row.spanId} project={row.project} />;
}

function DecisionDetails({ row, close }: { row: FeedRow; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const guard = row.verdictType === 'guardrail';
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      className={s.dialog}
      ref={dialog}
      aria-label="Decision details"
      onClose={close}
      onClick={(event) => {
        if (event.target === dialog.current) close();
      }}
    >
      <article>
        <div className={s.dialogHead}>
          <Outcome row={row} />
          <span>
            {row.project} · {row.evaluatedAt ? utc(row.evaluatedAt) : row.time}
          </span>
          <button type="button" aria-label="Close decision" onClick={close}>
            <X size={19} />
          </button>
        </div>
        <div>
          <h2>{displayName(row.tool, true)}</h2>
          <p>
            {displayName(row.agent)} · {displayName(row.rule)} · Severity {Math.round(row.severity * 100)}%
          </p>
        </div>
        {row.reason && (
          <section className={s.reason}>
            <h3>{guard ? 'Policy decision' : 'Audit finding'}</h3>
            <p>{row.reason}</p>
          </section>
        )}
        {row.flags
          ?.filter(
            (flag) => flag.type !== row.rule || flag.reason !== row.reason || flag.severity !== row.severity,
          )
          .map((flag, i) => (
            <section key={i}>
              <h3>
                {displayName(flag.type)} · {Math.round(100 * flag.severity)}% severity
              </h3>
              <p>{flag.reason}</p>
            </section>
          ))}
        <div className={s.payloads}>
          <Payload title="Arguments" value={row.arguments} />
          <Payload
            title={row.decision === 'cached' ? 'Cached result' : 'Result'}
            value={row.result ?? (row.decision === 'blocked' ? 'Blocked before execution' : null)}
          />
        </div>
        {row.reasoningSnippet && <Payload title="Recorded agent note" value={row.reasoningSnippet} />}
        <div className={s.debug}>
          <div className={s.debugTitle}>
            <h3>Developer details</h3>
            <TraceAction row={row} />
          </div>
          <div>
            Tool <code>{row.tool}</code> · Agent <code>{row.agent}</code>
          </div>
          <div>
            Rule <code>{row.rule}</code> · Judge <code>{row.judgeModel || 'Unknown'}</code>{' '}
            {row.promptVersion}
          </div>
          <Identifiers
            trace={guard ? null : row.trace}
            source={guard ? row.trace : undefined}
            span={row.spanId}
            verdict={row.id}
          />
        </div>
      </article>
    </dialog>
  );
}

export default function PolicyFeed() {
  const { state } = useDashboard();
  const [severity, setSeverity] = useState('all');
  const [decision, setDecision] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<FeedRow | null>(null);
  const term = search.trim().toLowerCase();
  const filtered = state.feed.filter((row) => {
    if (severity !== 'all' && row.severity <= Number(severity)) return false;
    if (decision !== 'all' && row.decision !== decision) return false;
    return (
      !term ||
      [
        row.project,
        row.trace,
        row.id,
        row.spanId,
        row.agent,
        row.tool,
        row.rule,
        row.reason,
        displayName(row.tool),
        displayName(row.agent),
        displayName(row.rule),
      ].some((value) => value?.toLowerCase().includes(term))
    );
  });
  return (
    <div className={s.feed}>
      <h1 className="work-title">Decisions</h1>
      <p className="work-muted">
        Inspect a policy decision or audit. Open a trace to see the surrounding calls.
      </p>
      <section className={s.panel}>
        <div className={s.toolbar}>
          <label className={s.search}>
            <Search size={16} />
            <input
              type="search"
              placeholder="Search by tool, agent, rule or ID"
              aria-label="Search decisions by tool, agent, rule or ID"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label className={s.select}>
            <select
              aria-label="Filter outcomes"
              value={decision}
              onChange={(e) => setDecision(e.target.value)}
            >
              <option value="all">All outcomes</option>
              {Object.entries(names).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
            <ChevronDown size={14} />
          </label>
          <label className={s.select}>
            <select
              aria-label="Filter severity"
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
            >
              <option value="all">All severities</option>
              <option value="0.8">Above 80%</option>
              <option value="0.5">Above 50%</option>
            </select>
            <ChevronDown size={14} />
          </label>
        </div>
        <table aria-label="Recent decisions" className={s.table}>
          <thead>
            <tr>
              {['Tool / Agent', 'Outcome', 'Rule or finding', 'Severity', 'Time', 'Context', ''].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => (
              <tr key={row.id} onClick={() => setSelected(row)}>
                <th scope="row">
                  <button type="button" title={row.tool} aria-label={'Inspect ' + row.tool + ' decision'}>
                    {displayName(row.tool, true)}
                  </button>
                  <small title={row.agent}>
                    {displayName(row.agent)}
                    {state.selectedProject === 'all' ? ' · ' + row.project : ''}
                  </small>
                </th>
                <td>
                  <Outcome row={row} />
                </td>
                <td>{row.decision === 'clean' ? 'No flags' : displayName(row.rule)}</td>
                <td>
                  <span>Severity </span>
                  {Math.round(100 * row.severity)}%
                </td>
                <td title={row.evaluatedAt ? utc(row.evaluatedAt) : row.time}>
                  {row.evaluatedAt ? timestamp(row.evaluatedAt) : row.time}
                </td>
                <td onClick={(e) => e.stopPropagation()}>
                  <TraceAction row={row} />
                </td>
                <td>
                  <ChevronRight size={15} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!filtered.length && (
          <p className={s.empty} role="status">
            {state.feed.length ? 'No matching decisions.' : 'No decisions recorded yet.'}
          </p>
        )}
        {!!filtered.length && (
          <div className={s.foot}>
            Showing {filtered.length} of {state.feed.length} recent decisions
          </div>
        )}
      </section>
      {selected && <DecisionDetails row={selected} close={() => setSelected(null)} />}
    </div>
  );
}
