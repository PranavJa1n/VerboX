'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

interface AboutClientProps {
  docsUrl: string;
  initialIndex?: number;
}

function JumpingBotScene() {
  return (
    <svg viewBox="0 0 320 240" className="w-full h-full" role="img" aria-label="Cartoon robot jumping">
      <defs>
        <radialGradient id="glow1" cx="50%" cy="55%" r="50%">
          <stop offset="0%" stopColor="#f25729" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="320" height="240" fill="#09090b" />
      <rect width="320" height="240" fill="url(#glow1)" />

      {/* Ground line & bouncing shadow */}
      <line x1="40" y1="202" x2="280" y2="202" stroke="#27272a" strokeWidth="2" strokeDasharray="6 6" />
      <ellipse cx="160" cy="202" rx="44" ry="8" fill="#f25729" opacity="0.25" className="animate-pulse" />

      {/* Floating data sparks */}
      <circle cx="72" cy="68" r="4" fill="#ffedd5" className="animate-ping" />
      <circle cx="248" cy="84" r="3.5" fill="#f25729" className="animate-pulse" />
      <rect x="234" y="46" width="10" height="10" rx="2" fill="none" stroke="#ffedd5" strokeWidth="2" className="animate-pulse" />

      {/* Jumping character */}
      <g className="animate-bounce">
        {/* Antenna */}
        <line x1="160" y1="54" x2="160" y2="36" stroke="#ffedd5" strokeWidth="3" strokeLinecap="round" />
        <circle cx="160" cy="32" r="6" fill="#f25729" />

        {/* Head */}
        <rect x="122" y="54" width="76" height="54" rx="16" fill="#18181b" stroke="#ffedd5" strokeWidth="3" />
        {/* Happy visor & eyes */}
        <rect x="134" y="68" width="52" height="24" rx="8" fill="#09090b" stroke="#f25729" strokeWidth="2" />
        <path d="M144 80 Q149 73 154 80" fill="none" stroke="#ffedd5" strokeWidth="3" strokeLinecap="round" />
        <path d="M166 80 Q171 73 176 80" fill="none" stroke="#ffedd5" strokeWidth="3" strokeLinecap="round" />

        {/* Raised cheering arms */}
        <path d="M122 126 Q92 104 94 76" fill="none" stroke="#ffedd5" strokeWidth="6" strokeLinecap="round" />
        <circle cx="94" cy="74" r="6" fill="#f25729" />
        <path d="M198 126 Q228 104 226 76" fill="none" stroke="#ffedd5" strokeWidth="6" strokeLinecap="round" />
        <circle cx="226" cy="74" r="6" fill="#f25729" />

        {/* Body */}
        <rect x="126" y="112" width="68" height="52" rx="14" fill="#f25729" stroke="#ffedd5" strokeWidth="3" />
        <circle cx="160" cy="138" r="11" fill="#09090b" stroke="#ffedd5" strokeWidth="2.5" />
        <circle cx="160" cy="138" r="4" fill="#ffedd5" />

        {/* Bent jumping legs */}
        <path d="M144 164 L132 182 L144 186" fill="none" stroke="#ffedd5" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M176 164 L188 182 L176 186" fill="none" stroke="#ffedd5" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

function JugglingGuardianScene() {
  return (
    <svg viewBox="0 0 320 240" className="w-full h-full" role="img" aria-label="Cartoon guardian juggling tokens">
      <defs>
        <radialGradient id="glow2" cx="50%" cy="55%" r="50%">
          <stop offset="0%" stopColor="#ffedd5" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="320" height="240" fill="#09090b" />
      <rect width="320" height="240" fill="url(#glow2)" />

      {/* Ground */}
      <line x1="40" y1="204" x2="280" y2="204" stroke="#27272a" strokeWidth="2" strokeDasharray="6 6" />

      {/* Juggling arc & flying tokens */}
      <path d="M90 124 Q160 22 230 124" fill="none" stroke="#f25729" strokeWidth="2" strokeDasharray="5 5" opacity="0.55" />
      <g className="animate-bounce">
        <circle cx="110" cy="70" r="13" fill="#f25729" stroke="#ffedd5" strokeWidth="2.5" />
        <text x="110" y="74" textAnchor="middle" fill="#fff" fontSize="11" fontFamily="monospace" fontWeight="bold">@</text>
      </g>
      <g className="animate-pulse">
        <circle cx="160" cy="40" r="14" fill="#18181b" stroke="#ffedd5" strokeWidth="2.5" />
        <path d="M154 40 L158 44 L167 35" fill="none" stroke="#f25729" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <g className="animate-bounce">
        <circle cx="212" cy="72" r="13" fill="#ffedd5" stroke="#f25729" strokeWidth="2.5" />
        <text x="212" y="76" textAnchor="middle" fill="#09090b" fontSize="10" fontFamily="monospace" fontWeight="bold">⚡</text>
      </g>

      {/* Character */}
      <g>
        {/* Head + beanie/visor */}
        <circle cx="160" cy="108" r="24" fill="#ffedd5" stroke="#f25729" strokeWidth="3" />
        <path d="M136 104 Q160 80 184 104 Z" fill="#f25729" />
        <circle cx="152" cy="112" r="3" fill="#09090b" />
        <circle cx="168" cy="112" r="3" fill="#09090b" />
        <path d="M153 120 Q160 126 167 120" fill="none" stroke="#09090b" strokeWidth="2.5" strokeLinecap="round" />

        {/* Hoodie body */}
        <path d="M128 136 Q160 128 192 136 L198 182 L122 182 Z" fill="#18181b" stroke="#ffedd5" strokeWidth="3" strokeLinejoin="round" />
        {/* Shield emblem */}
        <path d="M160 144 L172 150 V160 C172 167 160 172 160 172 C160 172 148 167 148 160 V150 Z" fill="#f25729" />

        {/* Juggling arms */}
        <path d="M128 144 Q102 138 98 116" fill="none" stroke="#ffedd5" strokeWidth="6" strokeLinecap="round" />
        <circle cx="98" cy="114" r="6" fill="#f25729" />
        <path d="M192 144 Q218 138 222 116" fill="none" stroke="#ffedd5" strokeWidth="6" strokeLinecap="round" />
        <circle cx="222" cy="114" r="6" fill="#f25729" />

        {/* Legs */}
        <line x1="146" y1="182" x2="144" y2="202" stroke="#ffedd5" strokeWidth="6" strokeLinecap="round" />
        <line x1="174" y1="182" x2="176" y2="202" stroke="#ffedd5" strokeWidth="6" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function RocketArchitectScene() {
  return (
    <svg viewBox="0 0 320 240" className="w-full h-full" role="img" aria-label="Cartoon astronaut riding a cloud rocket">
      <defs>
        <radialGradient id="glow3" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#f25729" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="320" height="240" fill="#09090b" />
      <rect width="320" height="240" fill="url(#glow3)" />

      {/* Stars */}
      <circle cx="56" cy="52" r="2.5" fill="#ffedd5" className="animate-pulse" />
      <circle cx="264" cy="48" r="3" fill="#ffedd5" className="animate-ping" />
      <circle cx="252" cy="144" r="2.5" fill="#f25729" className="animate-pulse" />
      <circle cx="70" cy="156" r="2" fill="#ffedd5" />

      {/* Floating cloud rocket + character */}
      <g className="animate-bounce">
        {/* Rocket flame */}
        <path d="M148 184 L160 214 L172 184 Z" fill="#f25729" className="animate-pulse" />
        <path d="M153 184 L160 202 L167 184 Z" fill="#ffedd5" />

        {/* Rocket body */}
        <path d="M160 72 C182 96 186 138 180 182 H140 C134 138 138 96 160 72 Z" fill="#18181b" stroke="#ffedd5" strokeWidth="3" />
        <path d="M140 156 L118 182 H140 Z" fill="#f25729" stroke="#ffedd5" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M180 156 L202 182 H180 Z" fill="#f25729" stroke="#ffedd5" strokeWidth="2.5" strokeLinejoin="round" />

        {/* Porthole with waving cartoon character */}
        <circle cx="160" cy="126" r="20" fill="#09090b" stroke="#f25729" strokeWidth="3" />
        <circle cx="160" cy="126" r="11" fill="#ffedd5" />
        <circle cx="156" cy="124" r="2" fill="#09090b" />
        <circle cx="164" cy="124" r="2" fill="#09090b" />
        <path d="M156 130 Q160 134 164 130" fill="none" stroke="#09090b" strokeWidth="2" strokeLinecap="round" />

        {/* Waving hand outside rocket */}
        <path d="M184 132 Q208 122 214 104" fill="none" stroke="#ffedd5" strokeWidth="5" strokeLinecap="round" />
        <circle cx="215" cy="102" r="5.5" fill="#f25729" />
      </g>

      {/* Soft cloud base */}
      <g fill="#27272a" opacity="0.85">
        <circle cx="122" cy="210" r="14" />
        <circle cx="144" cy="206" r="18" />
        <circle cx="176" cy="206" r="18" />
        <circle cx="198" cy="210" r="14" />
      </g>
    </svg>
  );
}

const TEAM: {
  name: string;
  role: string;
  scene: ReactNode;
  bio: string;
  tags: string[];
}[] = [
  {
    name: 'Akshat Gupta',
    role: 'Backend Systems & Multi-Agent Engine',
    scene: <JumpingBotScene />,
    bio: 'Designed the Tier 2 LLM Judge, Redis deduplication orchestrator, and the two-stage contradiction detection pipeline using spaCy and Azure OpenAI.',
    tags: ['FastAPI', 'Redis', 'LLM Judge'],
  },
  {
    name: 'Madhav Garg',
    role: 'SDK, Guardrails & Control Plane UI',
    scene: <JugglingGuardianScene />,
    bio: 'Built the Python SDK decorators (@guard & @trace), live guardrail fail-modes, and the VerboX Control Plane dashboard experience.',
    tags: ['Python SDK', 'Next.js', 'HITL'],
  },
  {
    name: 'Pranav Jain',
    role: 'Architecture, Policy Engine & Cloud',
    scene: <RocketArchitectScene />,
    bio: 'Architected the deterministic YAML policy evaluator, multi-tenant authentication, MongoDB/Cosmos DB integration, and deployment pipelines.',
    tags: ['Policy-as-Code', 'MongoDB', 'Cloud'],
  },
];

export default function AboutClient({ docsUrl }: AboutClientProps) {
  return (
    <div className="min-h-screen flex flex-col bg-black font-sans text-slate-100 w-full items-center justify-between overflow-x-hidden relative">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_at_top,rgba(242,87,41,0.16),transparent_65%)]"
      />

      {/* NAV matching Login/SignIn */}
      <nav className="bg-black/85 backdrop-blur w-[92%] md:w-[90%] my-4 md:my-8 sticky top-3 md:top-6 z-20 border border-white/80 rounded-br-2xl rounded-tl-2xl text-orange-100 px-4 md:px-8">
        <div className="flex items-center justify-between gap-3 h-16 md:h-20">
          <Link href="/login" className="flex items-center shrink-0">
            <img src="/logo.png" alt="logo" className="h-8 md:h-10 w-auto" />
            <p className="text-xl md:text-2xl mx-1 font-semibold tracking-tight">verboX</p>
          </Link>

          <div className="hidden md:block border border-white/80 h-12" />
          <ul className="hidden md:flex justify-around flex-1 max-w-md mx-auto text-base">
            <li>
              <a href={docsUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                Docs
              </a>
            </li>
            <li>
              <Link href="/about" className="underline text-white">
                About Us
              </Link>
            </li>
          </ul>
          <div className="hidden md:block border border-white/80 h-12" />

          <div className="flex items-center shrink-0">
            <Link
              href="/login"
              className="border border-white/80 rounded-br-lg h-9 px-4 flex items-center whitespace-nowrap mx-1 md:mx-2 text-sm md:text-base bg-orange-100 text-black font-medium hover:bg-orange-200 transition"
            >
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* MAIN */}
      <main className="flex-1 w-[92%] md:w-[90%] max-w-6xl py-8 md:py-12 space-y-14 z-10">
        {/* Hero */}
        <section className="border border-white/40 rounded-br-3xl rounded-tl-3xl bg-zinc-950/75 p-8 md:p-12 text-center space-y-4">
          <span className="inline-block text-xs font-mono text-orange-100 border border-orange-100/40 px-3.5 py-1 rounded-br-lg rounded-tl-lg uppercase tracking-wider">
            About VerboX
          </span>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white">
            Built to make AI agents <span className="text-orange-100">safe &amp; accountable.</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-3xl mx-auto leading-relaxed">
            Multi-agent systems can fail silently — burning tokens on duplicate calls, contradicting each other, or firing destructive production actions. VerboX sits between your agents and their tools as a lightweight, policy-first control plane.
          </p>
        </section>

        {/* Team 3-Card Grid */}
        <section className="space-y-6">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-orange-100/80">The Builders</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">Meet the Team</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {TEAM.map((member) => (
              <article
                key={member.name}
                className="flex flex-col border border-white/50 hover:border-orange-100/80 rounded-br-3xl rounded-tl-3xl bg-zinc-950/85 overflow-hidden transition-colors"
              >
                <div className="p-5 pb-0">
                  <div className="aspect-[4/3] w-full overflow-hidden rounded-br-2xl rounded-tl-2xl border border-white/30 bg-zinc-950">
                    {member.scene}
                  </div>
                </div>

                <div className="p-6 flex-1 flex flex-col">
                  <span className="self-start inline-block border border-orange-100/40 bg-orange-100/10 text-orange-100 px-3 py-1 text-[11px] font-mono rounded-br-lg rounded-tl-lg mb-3">
                    {member.role}
                  </span>
                  <h3 className="text-2xl font-bold text-white mb-2">{member.name}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed flex-1">{member.bio}</p>

                  <div className="flex flex-wrap gap-2 pt-5 mt-auto">
                    {member.tags.map((tag) => (
                      <span
                        key={tag}
                        className="border border-white/25 bg-black px-3 py-1 text-[11px] font-mono text-orange-100 rounded-br-md rounded-tl-md"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="w-full border-t border-white/15 bg-zinc-950 text-slate-300 mt-10">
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
                  <Link href="/about" className="hover:text-orange-100 transition">
                    About Us
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="hover:text-orange-100 transition">
                    Control Plane Login
                  </Link>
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
