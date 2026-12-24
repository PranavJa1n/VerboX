import type { TopologyStep } from './types';

// Keep raw names in the detail view. Only prettify conventional snake_case labels.
export function displayName(value: string, tool = false) {
  const name = (tool ? value.replace(/_tool$/, '') : value).replace(/_+/g, ' ').trim();
  return name ? name[0].toUpperCase() + name.slice(1) : value || 'Unknown';
}

export function shortId(id: string) {
  return id.length > 14 ? id.slice(0, 8) + '…' + id.slice(-4) : id;
}

export function timestamp(at?: string | null) {
  if (!at) return 'Time unavailable';
  const date = new Date(/(Z|[+-]\d\d:\d\d)$/.test(at) ? at : at + 'Z');
  return Number.isNaN(date.getTime())
    ? 'Time unavailable'
    : date.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
}

export function elapsed(ms: number | null) {
  if (ms === null) return '—';
  if (ms === 0) return '0 ms';
  if (ms < 1) return '<1 ms';
  if (ms < 1000) return Math.round(ms) + ' ms';
  if (ms < 60000) return Number((ms / 1000).toFixed(2)) + ' s';
  const seconds = Math.floor(ms / 1000);
  return Math.floor(seconds / 60) + 'm ' + (seconds % 60) + 's';
}

function millis(value: string | null) {
  const time = value && Date.parse(value);
  return typeof time === 'number' && Number.isFinite(time) ? time : null;
}

export function timeline(steps: TopologyStep[]) {
  const calls = steps.map((step) => {
    const start = millis(step.start_time);
    const end = millis(step.end_time);
    const duration = start !== null && end !== null && end >= start ? end - start : null;
    return { step, start, end, duration };
  });
  const starts = calls.flatMap((call) => (call.start === null ? [] : [call.start]));
  const ends = calls.flatMap((call) => (call.duration === null ? [] : [call.end!]));
  const origin = starts.length ? Math.min(...starts) : null;
  // The observed window includes gaps. Adding durations would count overlaps twice.
  const windowMs = origin === null ? 0 : Math.max(...starts, ...ends) - origin;
  const complete = calls.length > 0 && calls.every((call) => call.duration !== null);
  return {
    windowMs,
    complete,
    rows: calls.map(({ step, start, duration }, i) => ({
      step,
      duration,
      index: i + 1,
      offset: start !== null && origin !== null ? start - origin : null,
    })),
  };
}
