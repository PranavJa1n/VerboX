'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { Brand } from '@/components/PublicNav';

const post = (step: string, body = {}) =>
  fetch('/api/auth/signup/' + step, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

export default function VerifyClient({ email }: { email: string }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [wait, setWait] = useState(30);

  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSent(false);
    setBusy(true);
    try {
      const res = await post('verify', { code });
      const data = await res.json();
      if (res.ok) return window.location.assign(data.destination);
      setError(data.detail);
    } catch {
      setError('Connection failed. Please try again.');
    }
    setBusy(false);
  }

  async function resend() {
    setError('');
    setSent(false);
    setBusy(true);
    try {
      const res = await post('resend');
      if (res.ok) {
        setCode('');
        setSent(true);
        setWait(30);
      } else setError((await res.json()).detail);
    } catch {
      setError('Connection failed. Please try again.');
    }
    setBusy(false);
  }

  return (
    <div className="vx-public vx-auth">
      <Brand />
      <main className="vx-auth-center">
        <h1>Verify your email</h1>
        <p>
          We sent a 6-digit code to
          <br />
          <b className="vx-auth-email">{email}</b>
        </p>
        <form onSubmit={submit}>
          <label>
            Verification code
            <input
              className="vx-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              title="Enter the 6-digit code"
              required
              autoFocus
            />
          </label>
          {error && <p role="alert">{error}</p>}
          {sent && <p role="status">We sent a new code. Older codes no longer work.</p>}
          <button className="vx-btn" disabled={busy}>
            {busy ? 'Please wait…' : 'Verify and create account'}
            <ArrowRight size={16} />
          </button>
        </form>
        <p>
          No email? Check your spam folder or{' '}
          <button disabled={busy || wait > 0} onClick={resend}>
            {wait ? `send again in ${wait}s` : 'send a new code'}
          </button>
        </p>
        <p>
          <a className="vx-auth-link" href="/login?mode=signup">
            Use a different email
          </a>
        </p>
      </main>
    </div>
  );
}
