'use client';

import { useEffect, useRef, useState } from 'react';
import { useDashboard } from '@/lib/dashboard-store';
import { api, errorMessage } from '@/lib/api';

export default function ApiKeyModal({ onClose }: { onClose: () => void }) {
  const { state, refresh } = useDashboard();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState('');
  const [policy, setPolicy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const prefix = policy ? state.user?.policy_key_prefix : state.user?.api_key_prefix;

  async function generate() {
    if (prefix && !confirm('Rotate this key? The existing key will stop working immediately.')) return;
    setBusy(true);
    setError('');
    try {
      const data = await api<{ api_key: string }>(policy ? 'auth/policy-key' : 'auth/api-key', {});
      setKey(data.api_key);
      void refresh();
    } catch (e) {
      setError(errorMessage(e));
    }
    setBusy(false);
  }
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      className="work-card w-[min(92vw,480px)] backdrop:bg-black/60 m-auto space-y-5"
    >
      <div className="flex items-center justify-between">
        <h2>API keys</h2>
        <button onClick={onClose} aria-label="Close API keys">
          ✕
        </button>
      </div>
      <div className="flex gap-2">
        {['Runtime', 'Policy editor'].map((role, i) => (
          <button
            key={role}
            disabled={busy || !!key}
            className={'work-btn ' + (policy === !!i ? '' : 'subtle')}
            onClick={() => setPolicy(!!i)}
          >
            {role}
          </button>
        ))}
      </div>
      <p>
        {policy
          ? 'This key can replace project rules. Use it only in trusted environments with verbox push.'
          : 'This key lets agents evaluate calls, send traces and use audit credits.'}
      </p>
      <p>
        Set <code>{policy ? 'VERBOX_POLICY_KEY' : 'VERBOX_KEY'}</code> in your secret store. Keep it out of
        source control.
      </p>
      {key ? (
        <>
          <p>Copy now. This key won’t be shown again.</p>
          <input
            className="work-field"
            aria-label="New API key"
            readOnly
            value={key}
            onFocus={(e) => e.target.select()}
          />
          <button
            className="work-btn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(key);
                setCopied(true);
              } catch {
                setError('Select the key and copy it manually.');
              }
            }}
          >
            {copied ? 'Copied' : 'Copy key'}
          </button>
        </>
      ) : (
        <>
          <p>{prefix || 'No key generated'}</p>
          <button className="work-btn" disabled={busy} onClick={generate}>
            {prefix ? 'Rotate key' : 'Generate key'}
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </dialog>
  );
}
