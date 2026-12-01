'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  const [isSignup, setIsSignup] = useState(true);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const endpoint = isSignup ? '/api/verbox/auth/signup' : '/api/verbox/auth/login';
      const body = isSignup
        ? { username, email, password }
        : { identifier, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.detail || 'Authentication failed');
        setBusy(false);
        return;
      }

      router.push('/');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-black text-slate-100 w-full items-center justify-between">
      {/* NAV matching verbox_frontend_wireframe */}
      <nav className="bg-black/85 backdrop-blur w-[92%] md:w-[90%] my-4 md:my-10 sticky top-3 md:top-10 z-10 border border-slate-700 rounded-br-2xl rounded-tl-2xl text-orange-100 px-4 md:px-8">
        <div className="flex items-center justify-between gap-3 h-16 md:h-20">
          <div className="flex items-center shrink-0">
            <img src="/logo.png" alt="logo" className="h-8 md:h-10 w-auto" />
            <p className="text-xl md:text-2xl mx-2 font-semibold tracking-tight">verboX</p>
          </div>

          <div className="flex items-center">
            <button
              type="button"
              onClick={() => {
                setIsSignup(true);
                setError(null);
              }}
              className={
                'border border-orange-100/60 rounded-br-lg h-8 px-3 md:w-24 mx-1 md:mx-2 text-sm md:text-base transition ' +
                (isSignup ? 'bg-orange-100 text-black font-semibold' : 'bg-black text-orange-100')
              }
            >
              Sign Up
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSignup(false);
                setError(null);
              }}
              className={
                'border border-orange-100/60 rounded-bl-lg h-8 px-3 md:w-24 mx-1 md:mx-2 text-sm md:text-base transition ' +
                (!isSignup ? 'bg-orange-100 text-black font-semibold' : 'bg-black text-orange-100')
              }
            >
              Log In
            </button>
          </div>
        </div>
      </nav>

      {/* AUTH CARD */}
      <main className="flex-1 w-full flex items-center justify-center p-4 md:p-8">
        <div className="border-r border-l border-slate-700 w-full max-w-xl flex flex-col rounded-br-3xl rounded-tl-3xl overflow-hidden bg-black">
          <div className="flex items-center w-full justify-center pt-4">
            <img src="/logo.png" alt="logo" className="h-24 md:h-32 w-auto" />
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col w-full flex-1 px-6 md:px-12 pb-2">
            {isSignup ? (
              <>
                <div className="relative w-full flex flex-col">
                  <label htmlFor="username" className="my-2.5 text-sm text-orange-100">
                    Username :
                  </label>
                  <input
                    id="username"
                    type="text"
                    required
                    minLength={2}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="remediation_dev"
                    autoComplete="username"
                    className="border border-slate-600 bg-black text-slate-100 w-full h-10 rounded-br-2xl rounded-tl-2xl px-3 focus:outline-none focus:border-orange-100"
                  />
                </div>

                <div className="relative w-full flex flex-col">
                  <label htmlFor="email" className="my-2.5 text-sm text-orange-100">
                    Email :
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="example@domain.com"
                    autoComplete="email"
                    className="border border-slate-600 bg-black text-slate-100 w-full h-10 rounded-br-2xl rounded-tl-2xl px-3 focus:outline-none focus:border-orange-100"
                  />
                </div>
              </>
            ) : (
              <div className="relative w-full flex flex-col">
                <label htmlFor="identifier" className="my-2.5 text-sm text-orange-100">
                  Username or Email :
                </label>
                <input
                  id="identifier"
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="username or example@domain.com"
                  autoComplete="username"
                  className="border border-slate-600 bg-black text-slate-100 w-full h-10 rounded-br-2xl rounded-tl-2xl px-3 focus:outline-none focus:border-orange-100"
                />
              </div>
            )}

            <div className="relative w-full flex flex-col">
              <label htmlFor="pass" className="my-2.5 text-sm text-orange-100">
                Password :
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="pass"
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="*******"
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  className="border border-slate-600 bg-black text-slate-100 w-full h-10 rounded-br-2xl rounded-tl-2xl px-3 focus:outline-none focus:border-orange-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="px-2 py-1 text-lg"
                  aria-label="Toggle password visibility"
                >
                  {showPass ? '🙈' : '👁️'}
                </button>
              </div>
            </div>

            {error && (
              <p className="mt-4 text-xs text-red-400 bg-red-950/40 border border-red-800/60 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <div className="w-full flex items-center justify-center my-6">
              <button
                type="submit"
                disabled={busy}
                className="border border-orange-100 rounded-br-lg h-10 px-6 bg-orange-100 text-black font-semibold hover:bg-orange-200 transition disabled:opacity-50"
              >
                {busy ? 'Please wait…' : isSignup ? 'Create account' : 'Log in'}
              </button>
            </div>
          </form>

          <div className="border-t border-slate-700 flex flex-wrap items-center justify-center gap-y-2 py-3 w-full mt-auto text-sm">
            <p className="text-slate-300">
              {isSignup ? 'Already have an account ?' : "Don't have an account ?"}
            </p>
            <button
              type="button"
              onClick={() => {
                setIsSignup((s) => !s);
                setError(null);
              }}
              className="border border-orange-100/60 rounded-bl-lg h-8 px-4 bg-black text-orange-100 mx-2 hover:bg-orange-100/10 transition"
            >
              {isSignup ? 'Log in' : 'Sign up'}
            </button>
          </div>
        </div>
      </main>

      <footer className="w-full py-4 text-center text-xs text-slate-500">
        VerboX Control Plane &bull; Multi-Tenant Agent Governance
      </footer>
    </div>
  );
}
