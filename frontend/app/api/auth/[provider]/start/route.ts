import { createHash, randomBytes } from 'node:crypto';
import { NextRequest } from 'next/server';
import { backend, FLOW, flowCookie, go, isProvider } from '@/lib/oauth';

export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (!isProvider(provider)) return go('/login?error=unavailable');
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const code_challenge = createHash('sha256').update(verifier).digest('base64url');
  try {
    const res = await backend(req, 'oauth/start', { provider, state, code_challenge });
    if (!res.ok) return go('/login?error=unavailable');
    const out = go((await res.json()).url);
    const next = req.nextUrl.searchParams.get('next');
    const terms = req.nextUrl.searchParams.get('terms') === '1';
    out.cookies.set(FLOW, JSON.stringify({ provider, state, verifier, next, terms }), flowCookie);
    return out;
  } catch {
    return go('/login?error=unavailable');
  }
}
