'use client';

import { useState } from 'react';
import { useDashboard } from '@/lib/dashboard-store';

export default function ApiKeyModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, generateApiKey } = useDashboard();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const rawKey = state.latestRawApiKey;
  const prefix = state.user?.api_key_prefix;

  const handleGenerate = async () => {
    setBusy(true);
    setError(null);
    setCopied(false);
    const res = await generateApiKey();
    if (!res.ok) {
      setError(res.error || 'Failed to generate API key');
    }
    setBusy(false);
  };

  const handleCopy = async () => {
    if (!rawKey) return;
    await navigator.clipboard.writeText(rawKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const snippetKey = rawKey || 'vbx_live_your_api_key_here';

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm p-4 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl bg-cream-surface border border-cream-border rounded-3xl p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-charcoal">VerboX API Key</h2>
            <p className="text-xs text-charcoal-muted">
              Account: <span className="font-semibold text-charcoal">{state.user?.username}</span> · Pass this key explicitly to{' '}
              <code className="font-mono">@guard</code> and <code className="font-mono">@trace</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-cream-warm hover:bg-cream-border text-charcoal flex items-center justify-center"
            aria-label="Close API Key modal"
          >
            ✕
          </button>
        </div>

        <div className="bg-cream-warm rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-charcoal-muted font-medium">Active key</span>
            <span className="font-mono text-charcoal">
              {prefix ? prefix : 'No API key generated yet'}
            </span>
          </div>

          {rawKey && (
            <div className="space-y-2">
              <p className="text-[11px] font-medium text-amber">
                Copy this key now — for security, the backend only stores a one-way HMAC-SHA256 hash and will not show it again.
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={rawKey}
                  className="flex-1 bg-cream-surface border border-cream-border rounded-xl px-3 py-2 font-mono text-xs text-charcoal"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-4 py-2 rounded-xl bg-charcoal text-cream-surface text-xs font-semibold hover:opacity-90"
                >
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>
          )}

          {error && <p className="text-xs text-terracotta">{error}</p>}

          <button
            type="button"
            disabled={busy}
            onClick={handleGenerate}
            className="w-full py-2.5 rounded-full bg-terracotta hover:bg-terracotta-hover text-white text-xs font-semibold transition disabled:opacity-50"
          >
            {busy ? 'Generating…' : prefix ? 'Regenerate API Key' : 'Generate API Key'}
          </button>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-charcoal">SDK Usage</p>
          <pre className="term rounded-2xl p-4 text-[11px] overflow-x-auto leading-relaxed">
{`from sdk.guardrail.decorator import guard
from sdk.tracing.decorator import trace

@guard(agent_id="remediation_engineer", api_key="${snippetKey}")
@trace(agent_id="remediation_engineer", api_key="${snippetKey}")
def scale_asg_tool(new_capacity: int) -> dict:
    return {"status": "scaled", "new_capacity": new_capacity}`}
          </pre>
        </div>
      </div>
    </div>
  );
}
