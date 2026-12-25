import 'server-only';
import { type NextRequest, NextResponse } from 'next/server';
import { visitorHeaders } from '@/lib/visitor';

export const PROVIDERS = { google: 'Google', github: 'GitHub' } as const;
export type Provider = keyof typeof PROVIDERS;
export const isProvider = (value: string): value is Provider => Object.hasOwn(PROVIDERS, value);

// Set after a provider redirects back, so these must be Lax. Scripts can never read them.
export const secureCookie = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
} as const;
export const FLOW = 'verbox_oauth';
export const LINK = 'verbox_oauth_link';
export const SIGNUP = 'verbox_signup';
export const signupCookie = { ...secureCookie, path: '/', maxAge: 900 } as const;
export const flowCookie = { ...secureCookie, path: '/api/auth', maxAge: 600 } as const;
export const sessionCookie = { ...secureCookie, path: '/', maxAge: 43200 } as const;

const destinations: Record<string, string> = { student: '/billing?student=1', billing: '/billing' };
export const destination = (next?: string | null) => (next && destinations[next]) || '/';

export function backend(req: NextRequest, path: string, body?: unknown) {
  const base = process.env.BACKEND_URL?.replace(/\/+$/, '');
  if (!base) throw new Error('BACKEND_URL is not set');
  return fetch(base + '/auth/' + path, {
    method: 'POST',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
    headers: { 'Content-Type': 'application/json', ...visitorHeaders(req) },
    body: JSON.stringify(body),
  });
}

export const sameOrigin = (req: NextRequest) =>
  req.headers.get('origin') === req.nextUrl.protocol + '//' + req.headers.get('host');

export function go(location: string) {
  return new NextResponse(null, { status: 303, headers: { Location: location, 'Cache-Control': 'no-store' } });
}

/** Buttons appear only for providers the API is configured for. */
export async function enabledProviders(): Promise<Provider[]> {
  try {
    const base = process.env.BACKEND_URL!.replace(/\/+$/, '');
    const res = await fetch(base + '/auth/oauth/providers', {
      signal: AbortSignal.timeout(20000),
      ...(process.env.NODE_ENV === 'production' ? { next: { revalidate: 300 } } : { cache: 'no-store' as const }),
    });
    if (!res.ok) return [];
    return ((await res.json()).providers as string[]).filter(isProvider);
  } catch {
    return [];
  }
}
