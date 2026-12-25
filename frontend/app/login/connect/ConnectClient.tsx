'use client';

import { useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { Brand } from '@/components/PublicNav';

export default function ConnectClient({ name }: { name: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
      });
      const data = await res.json();
      if (res.ok) return window.location.assign(data.destination);
      setError(data.detail || 'Could not connect your account.');
    } catch {
      setError('Connection failed. Please try again.');
    }
    setBusy(false);
  }

  return (
    <div className="vx-public vx-auth">
      <Brand />
      <main className="vx-auth-center">
        <h1>Connect {name}</h1>
        <p>You already have a VerboX account with this email. Enter its password once to connect {name}.</p>
        <form onSubmit={submit}>
          <label>
            VerboX password
            <input required name="password" type="password" maxLength={72} autoComplete="current-password" autoFocus />
          </label>
          <a className="vx-forgot" href="/forgot-password">
            Forgot password?
          </a>
          {error && <p role="alert">{error}</p>}
          <button className="vx-btn" disabled={busy}>
            {busy ? 'Please wait…' : `Connect ${name}`}
            <ArrowRight size={16} />
          </button>
        </form>
        <p>
          <a className="vx-auth-link" href="/login">
            Return to log in
          </a>
        </p>
      </main>
    </div>
  );
}
