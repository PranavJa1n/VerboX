'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { Brand } from '@/components/PublicNav';

export default function ResetClient() {
  const [token, setToken] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    // The token arrives in the URL fragment. Keep it in memory and remove it from the address bar and history.
    // Effects can run twice (React Strict Mode), so an empty fragment must never clear a token already read.
    function readToken() {
      const found = new URLSearchParams(window.location.hash.slice(1)).get('token') || '';
      setToken((current) => found || current || '');
      if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
    }
    readToken();
    // Opening another reset link in this same tab only changes the fragment.
    window.addEventListener('hashchange', readToken);
    return () => window.removeEventListener('hashchange', readToken);
  }, []);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get('password') || '');
    if (password !== String(form.get('confirm') || '')) {
      setError('The two passwords do not match.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/verbox/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) setDone(data.message || 'Password changed. Log in with your new password.');
      else setError(data.detail || 'Could not change the password. Please try again.');
    } catch {
      setError('Connection failed. Please try again.');
    }
    setBusy(false);
  }

  return (
    <div className="vx-public vx-auth">
      <Brand />
      <main className="vx-auth-center">
        <h1>Choose a new password</h1>
        {token === null ? (
          <p>Checking your link…</p>
        ) : done ? (
          <>
            <p className="vx-auth-notice" role="status">
              <CheckCircle2 size={18} />
              <span>{done}</span>
            </p>
            <p>You were signed out on every device where you were logged in.</p>
            <a className="vx-btn" href="/login">
              Log in <ArrowRight size={16} />
            </a>
          </>
        ) : !token ? (
          <>
            <p role="alert">This page needs the link from your reset email. Open the link again, or request a new one.</p>
            <a className="vx-btn" href="/forgot-password">
              Request a new link <ArrowRight size={16} />
            </a>
          </>
        ) : (
          <form onSubmit={submit}>
            <label>
              New password
              <div className="relative">
                <input
                  required
                  name="password"
                  type={visible ? 'text' : 'password'}
                  minLength={12}
                  maxLength={72}
                  placeholder="At least 12 characters"
                  autoComplete="new-password"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setVisible(!visible)}
                  aria-label={visible ? 'Hide password' : 'Show password'}
                >
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            <label>
              Confirm new password
              <input
                required
                name="confirm"
                type={visible ? 'text' : 'password'}
                minLength={12}
                maxLength={72}
                autoComplete="new-password"
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="vx-btn" disabled={busy}>
              {busy ? 'Please wait…' : 'Change password'}
              <ArrowRight size={16} />
            </button>
          </form>
        )}
        {!done && (
          <p>
            <a className="vx-auth-link" href="/login">
              Back to log in
            </a>
          </p>
        )}
      </main>
    </div>
  );
}
