'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  CircleDashed,
  Clock3,
  Layers,
  Search,
  Users,
  Wrench,
} from 'lucide-react';
import { useDashboard } from '@/lib/dashboard-store';
import { displayName, elapsed, shortId, timeline, timestamp } from '@/lib/trace-view';
import type { TopologyData, TopologyStep } from '@/lib/types';
import { CopyId, Identifiers, Payload, TraceLink } from '../TraceContext';
import s from './Timeline.module.css';

const auditLabels = {
  flagged: { text: 'Flagged', icon: CircleAlert },
  clean: { text: 'Clean', icon: CheckCircle2 },
  unassessed: { text: 'No audit', icon: CircleDashed },
};

function TracePicker({ data }: { data: TopologyData }) {
  const { state, openTrace } = useDashboard();
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const term = query.trim().toLowerCase();
  const matches = data.recent.filter((r) =>
    [r.trace_id, r.project, r.tool, r.agent, displayName(r.tool), displayName(r.agent)].some((v) =>
      v.toLowerCase().includes(term),
    ),
  );
  function choose(trace: string, project?: string) {
    setQuery('');
    setExpanded(false);
    openTrace(trace, project);
  }
  const lookup = !!term && !matches.some((r) => r.trace_id === query.trim());
  return (
    <aside className={s.picker}>
      <h2>Recent traces</h2>
      <button className={s.mobileToggle} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        Choose a trace <ChevronDown size={16} />
      </button>
      <div className={s.choices} data-open={expanded}>
        <form
          className={s.search}
          onSubmit={(e) => {
            e.preventDefault();
            const item = matches.find((r) => r.trace_id === query.trim()) ?? matches[0];
            if (item) choose(item.trace_id, item.project);
            else if (term) choose(query.trim());
          }}
        >
          <Search size={15} />
          <input
            type="search"
            placeholder="Tool, agent or trace ID"
            aria-label="Find a recent trace or paste its full ID"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            maxLength={160}
            autoComplete="off"
          />
        </form>
        <div className={s.recents}>
          {matches.map((r) => {
            const active = r.trace_id === data.active_trace_id && r.project === data.active_project;
            return (
              <button
                type="button"
                key={JSON.stringify([r.project, r.trace_id])}
                aria-current={active ? 'true' : undefined}
                title={r.project + ' · ' + r.agent + ' · ' + r.tool + ' · ' + r.trace_id}
                onClick={() => choose(r.trace_id, r.project)}
              >
                <strong>{displayName(r.tool, true)}</strong>
                <span>
                  {displayName(r.agent)}
                  {state.selectedProject === 'all' ? ' · ' + r.project : ''}
                </span>
                <span>
                  <time>{timestamp(r.last_start)}</time>
                  <code>{shortId(r.trace_id)}</code>
                </span>
              </button>
            );
          })}
          {!matches.length && <p>{term ? 'No recent match.' : 'No recent traces.'}</p>}
          {lookup && (
            <button type="button" className={s.lookup} onClick={() => choose(query.trim())}>
              Find by exact trace ID
            </button>
          )}
        </div>
        <p>Listed by the most recent tool call. Paste a full trace ID to find older runs.</p>
      </div>
    </aside>
  );
}

function StepDetails({ step, trace, parent }: { step: TopologyStep; trace: string; parent?: number }) {
  return (
    <div className={s.details}>
      {step.flags.map((flag, i) => (
        <div className={s.finding} key={i}>
          <b>
            {displayName(flag.type)} · {Math.round(flag.severity * 100)}% severity
          </b>
          <p>{flag.reason}</p>
        </div>
      ))}
      {parent && (
        <p>
          Parent call <b>#{parent}</b>
        </p>
      )}
      <div className={s.payloads}>
        <Payload title="Arguments" value={step.arguments} />
        <Payload title="Result" value={step.result} />
      </div>
      {step.reasoning_snippet && <Payload title="Recorded agent note" value={step.reasoning_snippet} />}
      <details className={s.technical}>
        <summary>IDs and exact timing</summary>
        <div className={s.raw}>
          <span>
            Agent <code>{step.agent}</code>
          </span>
          <span>
            Tool <code>{step.tool}</code>
          </span>
        </div>
        <Identifiers
          trace={trace}
          span={step.span_id}
          parent={step.parent_span_id}
          verdict={step.verdict_id}
        />
        <p>
          Start <code>{step.start_time || 'Not recorded'}</code>
        </p>
        <p>
          End <code>{step.end_time || 'Not recorded'}</code>
        </p>
      </details>
    </div>
  );
}

function Timeline({ data }: { data: TopologyData }) {
  const { state } = useDashboard();
  const target = state.selectedTrace?.span;
  const trace = data.active_trace_id!;
  const { rows, windowMs, complete } = timeline(data.steps);
  const single = rows.length === 1;
  const agents = new Set(rows.map((r) => r.step.agent)).size;
  const flagged = rows.filter((r) => r.step.audit === 'flagged').length;
  const missing = rows.filter((r) => r.step.audit === 'unassessed').length;
  const [opened, setOpened] = useState<string | number | null>(target || null);
  const [flagsOnly, setFlagsOnly] = useState(false);
  const targetElement = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (target) targetElement.current?.scrollIntoView({ block: 'nearest' });
  }, [target]);
  const scale = windowMs > 0 && !single;
  const first = rows[0].step;
  const audit = auditLabels[first.audit];
  return (
    <article className={s.run}>
      <div className={s.head}>
        <div className={s.meta}>
          <span>{data.active_project}</span>
          <span title={first.start_time || undefined}>
            {first.start_time ? 'Started ' + timestamp(first.start_time) : 'Start unknown'}
          </span>
          <div>
            Trace <CopyId value={trace} label="trace ID" compact />
          </div>
        </div>
        <div className={s.title}>
          <h2>{single ? displayName(first.tool, true) : 'Tool timeline'}</h2>
          {single && (
            <span className={s.status} data-audit={first.audit}>
              <audit.icon size={16} />
              {audit.text}
            </span>
          )}
          {flagged > 0 && !single && (
            <button type="button" aria-pressed={flagsOnly} onClick={() => setFlagsOnly(!flagsOnly)}>
              <CircleAlert size={15} />
              {flagsOnly ? 'Show all calls' : 'Show flagged (' + flagged + ')'}
            </button>
          )}
        </div>
        <div className={s.stats}>
          {!single && (
            <span>
              <Wrench size={15} />
              {rows.length} calls
            </span>
          )}
          <span>
            <Users size={15} />
            {single ? displayName(first.agent) : agents + (agents === 1 ? ' agent' : ' agents')}
          </span>
          <span>
            <Clock3 size={15} />
            {complete ? (windowMs === 0 ? '<1 ms' : elapsed(windowMs)) + ' elapsed' : 'Timing incomplete'}
          </span>
          {!single && missing > 0 && <span>{missing} without an audit</span>}
        </div>
        {data.truncated && <p>Showing the first 200 calls. Totals cover these calls only.</p>}
        {target && !rows.some((r) => r.step.span_id === target) && (
          <p role="status">The linked span is outside the displayed calls.</p>
        )}
      </div>
      {scale && (
        <div className={s.axis} aria-hidden="true">
          <span>Tool / Agent</span>
          <div className={s.ticks}>
            {[0, 0.25, 0.5, 0.75, 1].map((t) => (
              <span key={t}>{windowMs < 4 && t > 0 && t < 1 ? '' : elapsed(windowMs * t)}</span>
            ))}
          </div>
          <span>Duration</span>
          <span>Audit</span>
        </div>
      )}
      {single ? (
        <StepDetails step={first} trace={trace} />
      ) : (
        <>
          <ol className={s.rows} aria-label="Tool calls in start order">
            {rows
              .filter((r) => !flagsOnly || !flagged || r.step.audit === 'flagged')
              .map(({ step, duration, offset, index }) => {
                const key = step.span_id || index;
                const isOpen = opened === key;
                const status = auditLabels[step.audit];
                const parentIndex = step.parent_span_id
                  ? rows.find((r) => r.step.span_id === step.parent_span_id)?.index
                  : undefined;
                const width = duration === null ? 0 : (duration / Math.max(windowMs, 1)) * 100;
                const left = offset === null ? 0 : (offset / Math.max(windowMs, 1)) * 100;
                return (
                  <li key={key} ref={target && target === step.span_id ? targetElement : undefined}>
                    <button
                      type="button"
                      className={s.call}
                      data-audit={step.audit}
                      data-scale={scale}
                      aria-expanded={isOpen}
                      onClick={() => setOpened(isOpen ? null : key)}
                    >
                      <span className={s.operation}>
                        <span className={s.number}>{index}</span>
                        <span>
                          <strong title={step.tool}>{displayName(step.tool, true)}</strong>
                          <small title={step.agent}>{displayName(step.agent)}</small>
                        </span>
                      </span>
                      <span className={s.track}>
                        {scale && offset !== null && duration !== null && (
                          <span className={s.rail}>
                            {width < 1 ? (
                              <span className={s.marker} style={{ left: left + '%' }} />
                            ) : (
                              <span className={s.bar} style={{ left: left + '%', width: width + '%' }} />
                            )}
                          </span>
                        )}
                        <span className={s.offset}>
                          {offset !== null ? '+' + elapsed(offset) : 'Start unknown'}
                        </span>
                      </span>
                      <span className={s.duration}>
                        {duration === null ? 'Unknown' : duration === 0 ? '<1 ms' : elapsed(duration)}
                      </span>
                      <span className={s.status}>
                        <status.icon size={15} />
                        {status.text}
                      </span>
                      <ChevronDown className={s.chevron} size={16} />
                    </button>
                    {isOpen && <StepDetails step={step} trace={trace} parent={parentIndex} />}
                  </li>
                );
              })}
          </ol>
          <div className={s.caption}>
            {scale
              ? 'Bars show when each call ran. Overlapping bars mean calls ran at the same time. '
              : 'Calls are listed in start order. '}
            {scale && rows.some((r) => r.duration !== null && r.duration < windowMs / 100)
              ? 'Dots mark the start of very short calls. '
              : ''}
            {complete ? '' : 'Missing or invalid timing is marked unknown. '}Select a call to inspect its
            inputs, result and IDs.
          </div>
        </>
      )}
    </article>
  );
}

function Conflicts({ data }: { data: TopologyData }) {
  const { state } = useDashboard();
  const isHere = (item: (typeof state.contradictions)[number]) =>
    item.project === data.active_project && item.traceId === data.active_trace_id;
  const conflicts = [...state.contradictions].sort((a, b) => Number(isHere(b)) - Number(isHere(a)));
  return (
    <section className={s.conflicts}>
      <div>
        <Layers size={17} />
        <h2>Conflicting claims</h2>
        <span>{state.selectedProject === 'all' ? 'All projects' : state.selectedProject}</span>
      </div>
      {!conflicts.length ? (
        <p>No conflicts reported for this selection.</p>
      ) : (
        conflicts.map((item) => (
          <details key={item.id}>
            <summary>
              <span>
                {isHere(item) ? 'This trace' : item.project} · {timestamp(item.evaluatedAt)} ·{' '}
                {Math.round((item.severity ?? 0) * 100)}% severity
              </span>
              <b>{item.text || 'Inspect conflicting claims'}</b>
            </summary>
            {item.statements?.map((statement, i) => (
              <blockquote key={i}>{statement}</blockquote>
            ))}
            <p>Judge · {item.judgeModel || 'Unknown'}</p>
            {item.traceId && !isHere(item) && <TraceLink trace={item.traceId} project={item.project} />}
            <Identifiers trace={item.traceId} verdict={item.verdictId || item.id} />
            {item.claims?.map((claim, i) => (
              <div key={i}>
                <Payload title={claim.agent_id + ' / ' + claim.tool_name} value={claim.result} />
                {claim.reasoning_snippet && <p>{claim.reasoning_snippet}</p>}
              </div>
            ))}
          </details>
        ))
      )}
    </section>
  );
}

export default function SwarmTopology() {
  const { state, ready } = useDashboard();
  const data = state.topology;
  if (!data) return null;
  return (
    <div className={s.workspace}>
      <div>
        <h1 className="work-title">Trace map</h1>
        <p className="work-muted">Inspect the timing and audit result of each recorded tool call.</p>
      </div>
      <div className={s.layout}>
        <TracePicker data={data} />
        <div className={s.content}>
          {!ready ? (
            <div className={s.empty} role="status">
              Loading trace…
            </div>
          ) : data.active_trace_id && data.steps.length ? (
            <Timeline
              key={JSON.stringify([data.active_project, data.active_trace_id, state.selectedTrace?.span])}
              data={data}
            />
          ) : (
            <div className={s.empty}>
              <Activity size={24} />
              {state.selectedTrace ? (
                <>
                  <h2>Trace unavailable</h2>
                  <p>Check the full ID and project, or choose a recent trace.</p>
                  <Identifiers trace={state.selectedTrace.id} />
                </>
              ) : (
                <>
                  <h2>No tool calls recorded yet</h2>
                  <a className="underline" href="/docs/tracing">
                    Learn how to send a trace
                  </a>
                </>
              )}
            </div>
          )}
          <Conflicts data={data} />
        </div>
      </div>
    </div>
  );
}
