'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, Copy } from 'lucide-react';
import { useDashboard } from '@/lib/dashboard-store';
import { shortId } from '@/lib/trace-view';
import s from './TraceContext.module.css';

export function CopyId({
  value,
  label,
  compact = false,
}: {
  value: string;
  label: string;
  compact?: boolean;
}) {
  const [state, setState] = useState<'ready' | 'copied' | 'error'>('ready');
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const message = state === 'copied' ? 'Copied' : state === 'error' ? 'Select to copy' : 'Copy ' + label;
  return (
    <span className={s.identifier}>
      <code title={value}>{compact && state !== 'error' ? shortId(value) : value}</code>
      <button
        type="button"
        aria-label={message}
        title={message}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setState('copied');
          } catch {
            setState('error');
          }
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setState('ready'), 2200);
        }}
      >
        {state === 'copied' ? <Check size={14} /> : <Copy size={14} />}
        <span className={state === 'error' ? undefined : 'sr-only'} aria-live="polite">
          {message}
        </span>
      </button>
    </span>
  );
}

export function TraceLink({
  trace,
  project,
  span,
}: {
  trace: string;
  project?: string;
  span?: string | null;
}) {
  const { openTrace } = useDashboard();
  if (!trace) return null;
  return (
    <button
      type="button"
      className={s.traceLink}
      title={'Open trace ' + trace}
      onClick={() => openTrace(trace, project, span)}
    >
      View trace <ArrowUpRight size={14} />
    </button>
  );
}

export function Identifiers({
  trace,
  span,
  parent,
  verdict,
  source,
}: {
  trace?: string | null;
  span?: string | null;
  parent?: string | null;
  verdict?: string | null;
  source?: string;
}) {
  const pairs = [
    ['Trace ID', trace],
    ['Span ID', span],
    ['Parent span ID', parent],
    ['Verdict ID', verdict],
    ['Source', source],
  ] as const;
  return (
    <dl className={s.ids}>
      {pairs.map(
        ([label, value]) =>
          value && (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <CopyId label={label} value={value} />
              </dd>
            </div>
          ),
      )}
    </dl>
  );
}

export function Payload({ title, value }: { title: string; value: unknown }) {
  return (
    <div className={s.payload}>
      <h4>{title}</h4>
      <pre tabIndex={0}>{value === undefined ? 'Not recorded' : JSON.stringify(value, null, 2)}</pre>
    </div>
  );
}
