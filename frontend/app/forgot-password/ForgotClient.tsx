'use client';

import { useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { Brand } from '@/components/PublicNav';

export default function ForgotClient() {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/verbox/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
      });
      const data = await res.json().catch(() => ({}));
      // Same message for every request, so the page never reveals whether an account exists.
      if (res.ok) setSent(true);
      else setError(data.detail || 'Could not send a reset link. Please try again.');
    } catch {
      setError('Connection failed. Please try again.');
    }
    setBusy(false);
  }

  return (
    <div className="vx-public vx-auth">
      <Brand />
      <main className="vx-auth-center">
        <h1>Reset your password</h1>
        {sent ? (
          <div role="status" className="vx-auth-sent">
            <p>
              Check your email for a link to reset your password.
              <br />
              If it doesn’t appear within a few minutes, check your spam folder.
            </p>
          </div>
        ) : (
          <>
            <p>Enter your username or email and we will send you a password reset link.</p>
            <form onSubmit={submit}>
              <label>
                Username or email
                <input required name="identifier" maxLength={254} autoComplete="username" autoFocus />
              </label>
              {error && <p role="alert">{error}</p>}
              <button className="vx-btn" disabled={busy}>
                {busy ? 'Please wait…' : 'Send password reset email'}
                <ArrowRight size={16} />
              </button>
            </form>
          </>
        )}
        <p>
          <a className="vx-auth-link" href="/login">
            Return to log in
          </a>
        </p>
      </main>
    </div>
  );
}
