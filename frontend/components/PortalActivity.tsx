'use client';

import { useEffect } from 'react';

const IDLE_MS = 60_000;
const PULSE_MS = 20_000;

// Keep telemetry separate from the dashboard's background data refresh.
// Only send state changes. The API owns the clock and account identity.
export default function PortalActivity() {
  useEffect(() => {
    let lastInput = 0;
    let timer: number | undefined;
    let running = false;

    function report(phase: 'start' | 'pulse' | 'stop') {
      void fetch('/api/verbox/auth/activity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        cache: 'no-store',
        body: JSON.stringify({ phase }),
      }).catch(() => {}); // An unavailable counter must not interrupt a workflow.
    }

    function stop() {
      if (!running) return;
      window.clearTimeout(timer);
      running = false;
      report('stop');
    }

    function pulse() {
      const remaining = IDLE_MS - (performance.now() - lastInput);
      if (remaining <= 0 || document.hidden || !document.hasFocus()) return stop();
      report('pulse');
      timer = window.setTimeout(pulse, Math.min(PULSE_MS, remaining));
    }

    function interact() {
      if (document.hidden || !document.hasFocus()) return;
      lastInput = performance.now();
      if (running) return;
      running = true;
      report('start');
      timer = window.setTimeout(pulse, PULSE_MS);
    }

    function visibility() {
      if (document.hidden) stop();
      else interact();
    }

    const events = ['pointermove', 'pointerdown', 'keydown', 'scroll', 'touchstart'];
    const listeners = new AbortController();
    const { signal } = listeners;
    for (const event of events)
      document.addEventListener(event, interact, { capture: true, passive: true, signal });
    document.addEventListener('visibilitychange', visibility, { signal });
    window.addEventListener('focus', interact, { signal });
    window.addEventListener('pageshow', interact, { signal });
    window.addEventListener('blur', stop, { signal });
    window.addEventListener('pagehide', stop, { signal });
    interact();
    return () => {
      listeners.abort();
      stop();
    };
  }, []);
  return null;
}
