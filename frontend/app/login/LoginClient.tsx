'use client';

import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { Brand } from '@/components/PublicNav';

export default function LoginClient({ signup, destination }: { signup: boolean; destination: string }) {
  const [create, setCreate] = useState(signup);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/verbox/auth/' + (create ? 'signup' : 'login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
      });
      if (res.ok) return window.location.assign(destination);
      setError((await res.json()).detail || 'Could not sign in.');
    } catch {
      setError('Connection failed. Please try again.');
    }
    setBusy(false);
  }
  return (
    <div className="vx-public vx-auth">
      <Brand />
      <main>
        <h1>{create ? 'Create your account' : 'Welcome back'}</h1>
        <p>{create ? 'Start with 50 free credits. No card required.' : 'Log in to your VerboX workspace.'}</p>
        <form onSubmit={submit} key={String(create)}>
          {create && (
            <label>
              Username
              <input
                name="username"
                minLength={2}
                maxLength={40}
                pattern="[A-Za-z0-9][A-Za-z0-9_.\-]*"
                autoComplete="username"
                required
              />
            </label>
          )}
          <label>
            {create ? 'Email' : 'Username or email'}
            <input
              required
              name={create ? 'email' : 'identifier'}
              type={create ? 'email' : 'text'}
              autoComplete={create ? 'email' : 'username'}
            />
          </label>
          <label>
            Password
            <div className="relative">
              <input
                required
                name="password"
                type={visible ? 'text' : 'password'}
                minLength={create ? 12 : 1}
                maxLength={72}
                placeholder={create ? 'At least 12 characters' : ''}
                autoComplete={create ? 'new-password' : 'current-password'}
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
          {error && <p role="alert">{error}</p>}
          <button className="vx-btn" disabled={busy}>
            {busy ? 'Please wait…' : create ? 'Create account' : 'Log in'}
            <ArrowRight size={16} />
          </button>
        </form>
        <p>
          {create ? 'Already registered?' : 'New to VerboX?'}{' '}
          <button
            disabled={busy}
            onClick={() => {
              setCreate(!create);
              setError('');
              setVisible(false);
            }}
          >
            {create ? 'Log in' : 'Sign up for free'}
          </button>
        </p>
      </main>
      <a href="/pricing">View pricing and student credits</a>
    </div>
  );
}
