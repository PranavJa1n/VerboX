'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface AboutClientProps {
  docsUrl: string;
  initialIndex: number;
}

const TEAM = [
  {
    name: 'Akshat Gupta',
    role: 'Backend Systems & Multi-Agent Engine',
    image: '/akshat.jpg',
    bio: 'Designed the Tier 2 LLM Judge, Redis deduplication orchestrator, and the two-stage contradiction detection pipeline using spaCy and Azure OpenAI.',
    tags: ['FastAPI', 'Redis', 'LLM Judge'],
  },
  {
    name: 'Madhav Garg',
    role: 'SDK, Guardrails & Control Plane UI',
    image: '/madhav.jpg',
    bio: 'Built the Python SDK decorators (@guard & @trace), live guardrail fail-modes, and the VerboX Control Plane dashboard experience.',
    tags: ['Python SDK', 'Next.js', 'HITL'],
  },
  {
    name: 'Pranav Jain',
    role: 'Architecture, Policy Engine & Cloud',
    image: '/pranav.jpg',
    bio: 'Architected the deterministic YAML policy evaluator, multi-tenant authentication, MongoDB/Cosmos DB integration, and deployment pipelines.',
    tags: ['Policy-as-Code', 'MongoDB', 'Cloud'],
  },
];

export default function AboutClient({ docsUrl, initialIndex }: AboutClientProps) {
  const [active, setActive] = useState(initialIndex);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActive((prev) => (prev + 1) % TEAM.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [paused]);

  const prevSlide = () => setActive((prev) => (prev - 1 + TEAM.length) % TEAM.length);
  const nextSlide = () => setActive((prev) => (prev + 1) % TEAM.length);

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

        {/* Team Carousel */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-orange-100/80">The Builders</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-white">Meet the Team</h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-orange-100 border border-white/30 bg-zinc-950 px-3.5 py-1.5 rounded-br-lg rounded-tl-lg">
                {paused ? 'Paused (hovering)' : 'Auto-rotating · 5s'}
              </span>
              <button
                type="button"
                onClick={prevSlide}
                aria-label="Previous team member"
                className="w-10 h-10 border border-white/60 rounded-bl-lg bg-black hover:bg-orange-100 hover:text-black text-orange-100 flex items-center justify-center transition-colors"
              >
                ←
              </button>
              <button
                type="button"
                onClick={nextSlide}
                aria-label="Next team member"
                className="w-10 h-10 border border-white/60 rounded-br-lg bg-black hover:bg-orange-100 hover:text-black text-orange-100 flex items-center justify-center transition-colors"
              >
                →
              </button>
            </div>
          </div>

          {/* Carousel viewport — pauses on pointer hover */}
          <div
            className="overflow-hidden border border-white/60 rounded-br-3xl rounded-tl-3xl bg-zinc-950/80"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
          >
            <div
              className="flex transition-transform duration-500 ease-out"
              style={{ transform: `translateX(-${active * 100}%)` }}
            >
              {TEAM.map((member) => (
                <div key={member.name} className="w-full shrink-0">
                  <div className="p-6 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-10 items-center">
                    <div className="md:col-span-5">
                      <div className="aspect-[4/3] w-full border border-white/40 rounded-br-2xl rounded-tl-2xl overflow-hidden bg-black">
                        <img
                          src={member.image}
                          alt={member.name}
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                    </div>
                    <div className="md:col-span-7 space-y-4">
                      <div className="space-y-2">
                        <span className="inline-block border border-orange-100/50 bg-orange-100/10 text-orange-100 px-3.5 py-1 text-xs font-mono rounded-br-lg rounded-tl-lg">
                          {member.role}
                        </span>
                        <h3 className="text-2xl sm:text-4xl font-bold text-white">{member.name}</h3>
                      </div>
                      <p className="text-base sm:text-lg text-slate-300 leading-relaxed">{member.bio}</p>
                      <div className="flex flex-wrap gap-2.5 pt-2">
                        {member.tags.map((tag) => (
                          <span
                            key={tag}
                            className="border border-white/30 bg-black px-3.5 py-1 text-xs font-mono text-orange-100 rounded-br-md rounded-tl-md"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Carousel dots */}
          <div className="flex items-center justify-center gap-3">
            {TEAM.map((member, idx) => (
              <button
                key={member.name}
                type="button"
                onClick={() => setActive(idx)}
                aria-label={`Show ${member.name}`}
                className={
                  'h-2.5 rounded-full transition-all ' +
                  (active === idx ? 'w-10 bg-orange-100' : 'w-2.5 bg-white/30 hover:bg-white/60')
                }
              />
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
