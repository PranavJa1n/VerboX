import test from 'node:test';
import assert from 'node:assert/strict';
import { displayName, elapsed, shortId, timeline, timestamp } from '../lib/trace-view.ts';

function call(start, end) {
  return {
    start_time: start === null ? null : new Date(start).toISOString(),
    end_time: end === null ? null : new Date(end).toISOString(),
  };
}

test('elapsed time uses recorded endpoints, including gaps and overlapping work', () => {
  const { rows, windowMs, complete } = timeline([
    call(1000, 6500),
    call(2500, 3000),
    call(8000, 12000),
    call(8900, 9000),
  ]);
  assert.equal(complete, true);
  assert.equal(windowMs, 11000);
  assert.deepEqual(
    rows.map((r) => r.offset),
    [0, 1500, 7000, 7900],
  );
  assert.deepEqual(
    rows.map((r) => r.duration),
    [5500, 500, 4000, 100],
  );
});

test('a single call uses its own duration and retains the original payload', () => {
  const step = { ...call(2000, 2010), span_id: '00000123', result: { ok: true } };
  const { rows, windowMs } = timeline([step]);
  assert.equal(windowMs, 10);
  assert.equal(rows[0].step, step);
  assert.equal(rows[0].offset, 0);
});

test('missing, invalid and reversed times never become fabricated durations', () => {
  const result = timeline([
    call(null, 1500),
    call(1000, null),
    call(1500, 1200),
    { start_time: 'invalid', end_time: null },
  ]);
  assert.equal(result.complete, false);
  assert.deepEqual(
    result.rows.map((r) => r.duration),
    [null, null, null, null],
  );
  assert.deepEqual(
    result.rows.map((r) => r.offset),
    [null, 0, 500, null],
  );
  assert.equal(timestamp('invalid'), 'Time unavailable');
  assert.equal(timeline([]).windowMs, 0);
});

test('calls recorded in the same millisecond have a zero-width window', () => {
  const result = timeline([call(250, 250), call(250, 250)]);
  assert.equal(result.complete, true);
  assert.equal(result.windowMs, 0);
  assert.equal(elapsed(0), '0 ms');
  assert.equal(elapsed(8700), '8.7 s');
  assert.equal(elapsed(65000), '1m 5s');
});

test('display names keep recognizable agent names, IDs are shortened only for presentation', () => {
  assert.equal(displayName('DOOM-01'), 'DOOM-01');
  assert.equal(displayName('get_pod_logs_tool', true), 'Get pod logs');
  assert.equal(displayName('telemetry_analyst'), 'Telemetry analyst');
  assert.equal(shortId('incident-983'), 'incident-983');
  assert.equal(shortId('6e5f2494-49bf-46b0-aa09-3d4cb53c86ef'), '6e5f2494…86ef');
});
