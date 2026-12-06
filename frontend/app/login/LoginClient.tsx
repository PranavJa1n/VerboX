'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

interface LoginClientProps {
  docsUrl: string;
  aboutUrl: string;
}

export default function LoginClient({ docsUrl, aboutUrl }: LoginClientProps) {
  const router = useRouter();
  const [isLoginView, setIsLoginView] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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
      const endpoint = isLoginView ? '/api/verbox/auth/login' : '/api/verbox/auth/signup';
      const body = isLoginView
        ? { identifier, password }
        : { username, email, password };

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

  const switchMode = (login: boolean) => {
    setIsLoginView(login);
    setError(null);
  };

  const activeUserValue = isLoginView ? identifier : email;

  return (
    <div className="min-h-screen m-0 p-0 flex flex-col bg-black font-sans text-slate-100 w-full items-center justify-between overflow-x-hidden">
      {/* NAV */}
      <nav className="bg-black/85 backdrop-blur w-[94%] sm:w-[92%] md:w-[90%] my-4 md:my-10 sticky top-3 md:top-10 z-20 border border-white/80 rounded-br-2xl rounded-tl-2xl text-orange-100 px-3 sm:px-4 md:px-8">
        <div className="flex items-center justify-between gap-2 sm:gap-3 h-14 sm:h-16 md:h-20 min-w-0">
          <div className="flex items-center shrink-0">
            <img src="/logo.png" alt="logo" className="h-7 sm:h-8 md:h-10 w-auto" />
            <p className="text-lg sm:text-xl md:text-2xl ml-1">verboX</p>
          </div>

          {/* Desktop links */}
          <div className="hidden md:block border border-white/80 h-12" />
          <ul className="hidden md:flex justify-around flex-1 max-w-md mx-auto">
            <li>
              <a href={docsUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                Docs
              </a>
            </li>
            <li>
              <a href={aboutUrl} className="hover:underline">
                About Us
              </a>
            </li>
          </ul>
          <div className="hidden md:block border border-white/80 h-12" />

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => switchMode(false)}
              className={
                'border border-white/80 rounded-br-lg h-8 px-2.5 sm:px-4 whitespace-nowrap text-xs sm:text-sm md:text-base transition ' +
                (!isLoginView ? 'bg-orange-100 text-black' : 'bg-black text-orange-100')
              }
            >
              Sign Up
            </button>
            <button
              type="button"
              onClick={() => switchMode(true)}
              className={
                'border border-white/80 rounded-bl-lg h-8 px-2.5 sm:px-4 whitespace-nowrap text-xs sm:text-sm md:text-base transition ' +
                (isLoginView ? 'bg-orange-100 text-black' : 'bg-black text-orange-100')
              }
            >
              Log In
            </button>
            {/* Mobile menu toggle */}
            <button
              type="button"
              aria-label="Menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="md:hidden h-8 w-8 shrink-0 flex items-center justify-center border border-white/80 rounded text-base leading-none"
            >
              {mobileMenuOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>

        {/* Mobile links */}
        {mobileMenuOpen && (
          <ul className="md:hidden absolute top-full left-0 right-0 mt-1 rounded-br-2xl rounded-tl-2xl border border-white/80 bg-black/95 backdrop-blur flex flex-col gap-3 py-3 text-center">
            <li>
              <a href={docsUrl} target="_blank" rel="noopener noreferrer" className="block hover:underline">
                Docs
              </a>
            </li>
            <li>
              <a href={aboutUrl} className="block hover:underline">
                About Us
              </a>
            </li>
          </ul>
        )}
      </nav>

      <main className="flex-1 w-full flex flex-col justify-center">
        <div className="flex md:flex-row flex-col w-full md:min-h-[80vh] justify-center">
          {/* AUTH CARD */}
          <div className="w-full md:w-1/2 p-4 md:p-8 flex items-center justify-center bg-transparent bg-none">
            <div className="border-r border-l border-white/80 w-full max-w-xl flex flex-col rounded-br-3xl rounded-tl-3xl overflow-hidden">
              <div className="flex items-center w-full justify-center">
                <img src="/logo.png" alt="logo" className="h-24 md:h-40 w-auto" />
              </div>

              <form onSubmit={handleSubmit} className="flex flex-col w-full flex-1 px-6 md:px-12">
                {!isLoginView && (
                  <div className="relative w-full flex flex-col">
                    <label htmlFor="username" className="my-3 md:my-4">
                      Username :
                    </label>
                    <div className="flex gap-2 items-center">
                      <input
                        className="border border-white/80 bg-transparent text-slate-100 w-full max-w-sm h-10 rounded-br-2xl rounded-tl-2xl p-2 focus:outline-none"
                        id="username"
                        type="text"
                        required
                        minLength={2}
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="remediation_dev"
                        autoComplete="username"
                      />
                      <p className="text-gray-500 text-sm">
                        {username.length > 0 ? username.length : ''}
                      </p>
                    </div>
                  </div>
                )}

                <div className="relative w-full flex flex-col">
                  <label htmlFor="email" className="my-3 md:my-4">
                    {isLoginView ? 'Username or Email :' : 'Email :'}
                  </label>
                  <div className="flex gap-2 items-center">
                    <input
                      className="border border-white/80 bg-transparent text-slate-100 w-full max-w-sm h-10 rounded-br-2xl rounded-tl-2xl p-2 focus:outline-none"
                      id="email"
                      type={isLoginView ? 'text' : 'email'}
                      required
                      value={activeUserValue}
                      onChange={(e) =>
                        isLoginView ? setIdentifier(e.target.value) : setEmail(e.target.value)
                      }
                      placeholder={isLoginView ? 'username or example@domain.com' : 'example@domain.com'}
                      autoComplete={isLoginView ? 'username' : 'email'}
                    />
                    <p className="text-gray-500 text-sm">
                      {activeUserValue.length > 0 ? activeUserValue.length : ''}
                    </p>
                  </div>
                </div>

                <div className="relative w-full flex flex-col">
                  <label htmlFor="pass" className="my-3 md:my-4">
                    Password :
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      className="border border-white/80 bg-transparent text-slate-100 w-full max-w-sm h-10 rounded-br-2xl rounded-tl-2xl p-2 focus:outline-none"
                      id="pass"
                      type={showPass ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="*******"
                      autoComplete={isLoginView ? 'current-password' : 'new-password'}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((s) => !s)}
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                      className="h-10 w-10 shrink-0 flex items-center justify-center rounded-br-xl rounded-tl-xl border border-white/60 text-orange-100 hover:bg-orange-100 hover:text-black transition-colors"
                    >
                      {showPass ? (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                          <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                          <line x1="1" y1="1" x2="23" y2="23" />
                        </svg>
                      ) : (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                    <p className="text-gray-500 text-sm">
                      {password.length > 0 ? password.length : ''}
                    </p>
                  </div>
                </div>

                {error && (
                  <p className="mt-4 text-xs text-red-400 border border-red-500/50 rounded-br-xl rounded-tl-xl px-3 py-2">
                    {error}
                  </p>
                )}

                <div className="w-full flex items-center justify-center my-6">
                  <button
                    type="submit"
                    disabled={busy}
                    className={
                      'border border-white/80 rounded-br-lg h-9 px-4 whitespace-nowrap transition disabled:opacity-50 ' +
                      (isLoginView ? 'bg-black text-orange-100' : 'bg-orange-100 text-black')
                    }
                  >
                    {busy ? 'Please wait...' : isLoginView ? 'Log in' : 'Create account'}
                  </button>
                </div>
              </form>

              <div className="border-t border-white/80 flex flex-wrap items-center justify-center gap-y-2 py-3 w-full mt-auto">
                <p>{isLoginView ? "Don't have an account ?" : 'Already have an account ?'}</p>
                <button
                  type="button"
                  onClick={() => switchMode(!isLoginView)}
                  className={
                    'border border-white/80 rounded-bl-lg h-8 px-4 whitespace-nowrap mx-2 transition ' +
                    (isLoginView ? 'bg-orange-100 text-black' : 'bg-black text-orange-100')
                  }
                >
                  {isLoginView ? 'Create account' : 'Log in'}
                </button>
              </div>
            </div>
          </div>

          {/* WINGS (desktop only) */}
          <div className="w-1/2 p-8 hidden md:block">
            <div className="relative w-full h-full min-h-[400px] flex justify-center items-center rotate-[15deg]">
              <div
                className="animate-hinge-left absolute right-1/2 w-1/2 h-full bg-contain bg-no-repeat bg-right"
                style={{ backgroundImage: "url('/left.png')" }}
              />
              <div
                className="animate-hinge-right absolute left-1/2 w-1/2 h-full bg-contain bg-no-repeat bg-left"
                style={{ backgroundImage: "url('/right.png')" }}
              />
            </div>
          </div>
        </div>

        {/* BOOSTED BY */}
        <div className="p-4 md:p-8">
          <h1 className="border-t border-white/80 flex justify-center items-center p-4 text-xl md:text-2xl rounded-br-2xl rounded-tl-2xl overflow-hidden">
            Boosted By :
          </h1>
          <div className="flex justify-center pb-2">
            <div className="border border-white/80 h-36 w-36 md:h-40 md:w-40 flex flex-col m-3 md:m-5 rounded-br-2xl rounded-tl-2xl overflow-hidden flex-none">
              <img src="/sarvam_logo_2.avif" alt="Sarvam" />
              <h1 className="border-t border-white/80 flex-1 items-center justify-center flex">SARVAM</h1>
            </div>
          </div>
        </div>

        {/* CAPABILITIES (scrollable landing section) */}
        <section className="w-[92%] md:w-[90%] mx-auto py-8 md:py-14 space-y-8">
          <div className="text-center space-y-2">
            <p className="text-xs font-mono uppercase tracking-widest text-orange-100/80">Behavioral Governance</p>
            <h2 className="text-2xl md:text-4xl font-semibold text-white">
              Guardrails &amp; Observability for AI Agent Swarms
            </h2>
            <p className="text-sm text-slate-400 max-w-2xl mx-auto">
              Intercept reckless tool calls before execution, deduplicate redundant swarm work, and audit every decision with an AI judge.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="border border-white/40 hover:border-orange-100/80 rounded-br-2xl rounded-tl-2xl p-6 space-y-3 bg-zinc-950/70 transition-colors">
              <span className="inline-block text-xs font-mono text-orange-100 border border-orange-100/40 px-2.5 py-0.5 rounded-br-lg rounded-tl-lg">
                TIER 1 GATEKEEPER
              </span>
              <h3 className="text-xl font-semibold text-white">Deterministic YAML Rules</h3>
              <p className="text-base text-slate-400 leading-relaxed">
                Evaluate tool arguments synchronously in milliseconds and block unsafe or unauthorized actions before they run.
              </p>
            </div>

            <div className="border border-white/40 hover:border-orange-100/80 rounded-br-2xl rounded-tl-2xl p-6 space-y-3 bg-zinc-950/70 transition-colors">
              <span className="inline-block text-xs font-mono text-orange-100 border border-orange-100/40 px-2.5 py-0.5 rounded-br-lg rounded-tl-lg">
                SHARED CACHE
              </span>
              <h3 className="text-xl font-semibold text-white">Per-User Redis Dedup</h3>
              <p className="text-base text-slate-400 leading-relaxed">
                Stop multiple agents from running identical tool calls. Serve cached results instantly with strict per-user isolation.
              </p>
            </div>

            <div className="border border-white/40 hover:border-orange-100/80 rounded-br-2xl rounded-tl-2xl p-6 space-y-3 bg-zinc-950/70 transition-colors">
              <span className="inline-block text-xs font-mono text-orange-100 border border-orange-100/40 px-2.5 py-0.5 rounded-br-lg rounded-tl-lg">
                TIER 2 AUDITOR
              </span>
              <h3 className="text-xl font-semibold text-white">LLM Judge &amp; HITL Loop</h3>
              <p className="text-base text-slate-400 leading-relaxed">
                Audit traces asynchronously with GPT-4o, catch multi-agent contradictions, and review verdicts in the dashboard.
              </p>
            </div>
          </div>
        </section>

        {/* SDK QUICKSTART */}
        <section className="w-[92%] md:w-[90%] mx-auto pb-14 space-y-6">
          <div className="border border-white/40 rounded-br-3xl rounded-tl-3xl p-6 md:p-8 bg-zinc-950/70 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-mono uppercase tracking-widest text-orange-100/80">3-Step Integration</p>
              <h3 className="text-xl md:text-2xl font-semibold text-white">Drop into any Python agent</h3>
              <ul className="space-y-2.5 text-sm text-slate-300">
                <li className="flex items-center gap-3">
                  <span className="font-mono text-xs text-orange-100 border border-orange-100/40 px-2 py-0.5 rounded-br-md rounded-tl-md">01</span>
                  Run <code className="font-mono text-orange-100">pip install verbox</code> &amp; set <code className="font-mono text-orange-100">VERBOX_KEY</code> in <code className="font-mono text-orange-100">.env</code>
                </li>
                <li className="flex items-center gap-3">
                  <span className="font-mono text-xs text-orange-100 border border-orange-100/40 px-2 py-0.5 rounded-br-md rounded-tl-md">02</span>
                  Wrap tools with <code className="font-mono text-orange-100">@guard</code> and <code className="font-mono text-orange-100">@trace</code>
                </li>
                <li className="flex items-center gap-3">
                  <span className="font-mono text-xs text-orange-100 border border-orange-100/40 px-2 py-0.5 rounded-br-md rounded-tl-md">03</span>
                  Monitor blocks, dedup savings &amp; contradictions live
                </li>
              </ul>
              <div className="pt-1">
                <a
                  href="https://pypi.org/project/verbox/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 border border-orange-100/60 bg-orange-100/10 hover:bg-orange-100 hover:text-black text-orange-100 px-3.5 py-1.5 rounded-br-lg rounded-tl-lg font-mono text-xs transition"
                >
                  <span>PyPI: pip install verbox</span>
                  <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>
            <div className="lg:col-span-7 border border-white/25 rounded-br-2xl rounded-tl-2xl bg-black p-4 md:p-5 font-mono text-xs text-slate-200 overflow-x-auto">
              <div className="flex items-center justify-between text-[11px] text-slate-500 pb-2 mb-3 border-b border-white/10">
                <span>agent_tools.py</span>
                <a
                  href="https://pypi.org/project/verbox/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-orange-100 hover:underline"
                >
                  pypi.org/project/verbox
                </a>
              </div>
              <pre className="leading-relaxed">
                {`from verbox import guard, trace

@guard(agent_id="remediation_engineer")
@trace(agent_id="remediation_engineer")
def scale_asg_tool(new_capacity: int) -> dict:
    pass`}
              </pre>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="w-full border-t border-white/15 bg-zinc-950 text-slate-300">
        <div className="max-w-6xl mx-auto px-6 py-14 space-y-10">
          <div className="flex flex-col md:flex-row justify-between gap-10">
            <div className="space-y-3 max-w-md">
              <div className="flex items-center gap-3 text-white">
                <img src="/logo.png" alt="logo" className="h-8 w-auto" />
                <span className="font-semibold text-xl">VerboX</span>
              </div>
              <p className="text-base text-slate-400 leading-relaxed">
                The behavioral governance &amp; policy-as-code engine for AI agents. Evaluate, deduplicate, and audit tool calls in real time.
              </p>
            </div>

            <div className="space-y-3 md:text-right">
              <h4 className="text-base font-semibold text-white">Resources</h4>
              <ul className="space-y-2.5 text-base">
                <li>
                  <a href="https://pypi.org/project/verbox/" target="_blank" rel="noopener noreferrer" className="hover:text-orange-100 transition">
                    PyPI Package (verbox)
                  </a>
                </li>
                <li>
                  <a href={docsUrl} target="_blank" rel="noopener noreferrer" className="hover:text-orange-100 transition">
                    SDK &amp; API Documentation
                  </a>
                </li>
                <li>
                  <a href={aboutUrl} className="hover:text-orange-100 transition">
                    About Us
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => switchMode(true)}
                    className="hover:text-orange-100 transition"
                  >
                    Control Plane Login
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-white/10 pt-6 text-center text-sm sm:text-base text-slate-400">
            © 2026 VerboX. Built by Akshat Gupta, Madhav Garg &amp; Pranav Jain.
          </div>
        </div>
      </footer>
    </div>
  );
}
