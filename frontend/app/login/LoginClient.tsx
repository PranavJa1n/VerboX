'use client';

import { Suspense, use, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { Brand } from '@/components/PublicNav';

const names = { google: 'Google', github: 'GitHub' };
const oauthErrors: Record<string, string> = {
  terms: 'No VerboX account uses that email yet. To create one, tick the box above, then choose Google or GitHub again.',
  failed: 'Sign-in did not finish. Please try again.',
  cancelled: 'Sign-in was cancelled.',
  email: 'That account has no verified email address, or it is already connected to another VerboX account.',
  busy: 'Too many attempts. Try again in 15 minutes.',
  unavailable: 'That sign-in method is unavailable right now. Please try again shortly.',
};

function SocialButtons({
  providers,
  query,
  onClick,
}: {
  providers: Promise<(keyof typeof names)[]>;
  query: string;
  onClick: (e: MouseEvent) => void;
}) {
  const enabled = use(providers);
  if (!enabled.length) return null;
  return (
    <div className="vx-social">
      <span>or continue with</span>
      {enabled.map((provider) => (
        <a key={provider} href={`/api/auth/${provider}/start` + (query && '?' + query)} onClick={onClick}>
          <i className={provider} aria-hidden="true" />
          {names[provider]}
        </a>
      ))}
    </div>
  );
}

export default function LoginClient({
  signup,
  destination,
  providers,
  next,
  oauthError,
}: {
  signup: boolean;
  destination: string;
  providers: Promise<(keyof typeof names)[]>;
  next?: string;
  oauthError?: string;
}) {
  const [create, setCreate] = useState(signup);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const terms = useRef<HTMLInputElement>(null);
  const [error, setError] = useState((oauthError && oauthErrors[oauthError]) || '');
  const query = new URLSearchParams({ ...(next && { next }), ...(create && agreed && { terms: '1' }) }).toString();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch(create ? '/api/auth/signup' : '/api/verbox/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...Object.fromEntries(new FormData(e.currentTarget)),
          ...(create && { terms: agreed, next }),
        }),
      });
      const data = await res.json();
      if (res.ok) return window.location.assign(data.destination || destination);
      setError(data.detail || 'Could not sign in.');
    } catch {
      setError('Connection failed. Please try again.');
    }
    setBusy(false);
  }
  return (
    <div className="vx-public vx-auth">
      <Brand />
      <main className="vx-auth-center">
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
          {!create && (
            <a className="vx-forgot" href="/forgot-password">
              Forgot password?
            </a>
          )}
          {create && (
            <label className="vx-terms">
              <input
                ref={terms}
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                required
              />
              <span>
                I agree to the{' '}
                <a href="/terms" target="_blank">
                  Terms
                </a>{' '}
                and{' '}
                <a href="/privacy" target="_blank">
                  Privacy policy
                </a>
              </span>
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="vx-btn" disabled={busy}>
            {busy ? 'Please wait…' : create ? 'Create account' : 'Log in'}
            <ArrowRight size={16} />
          </button>
        </form>
        <Suspense
          fallback={
            <div className="vx-social" aria-hidden="true">
              <span>or continue with</span>
              <b />
              <b />
            </div>
          }
        >
          <SocialButtons
            providers={providers}
            query={query}
            onClick={(e) => {
              // These buttons also create accounts, so they need the same agreement.
              if (create && !agreed) {
                e.preventDefault();
                terms.current?.reportValidity();
              }
            }}
          />
        </Suspense>
        <p>
          {create ? 'Already registered?' : 'New to VerboX?'}{' '}
          <button
            disabled={busy}
            onClick={() => {
              setCreate(!create);
              setError('');
              setVisible(false);
              setAgreed(false);
            }}
          >
            {create ? 'Log in' : 'Sign up for free'}
          </button>
        </p>
      </main>
      <footer className="vx-auth-foot">
        <a href="/pricing">Pricing and student credits</a> · <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a>
      </footer>
    </div>
  );
}
