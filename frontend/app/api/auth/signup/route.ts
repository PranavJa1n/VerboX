import { NextRequest, NextResponse } from 'next/server';
import { backend, sameOrigin, SIGNUP, signupCookie } from '@/lib/oauth';

/** Starts a sign-up. The account is created when the emailed code is entered. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ detail: 'Cross-site request denied' }, { status: 403 });
  try {
    const { next, ...person } = await req.json();
    const res = await backend(req, 'signup', person);
    const data = await res.json();
    if (!res.ok || !data.verify_token) {
      const detail = typeof data.detail === 'string' ? data.detail : 'Check your details and try again.';
      return NextResponse.json({ detail }, { status: res.ok ? 502 : res.status });
    }
    const out = NextResponse.json({ destination: '/login/verify' });
    out.cookies.set(SIGNUP, JSON.stringify({ token: data.verify_token, email: data.email, next }), signupCookie);
    return out;
  } catch {
    return NextResponse.json({ detail: 'VerboX is unavailable. Please try again shortly.' }, { status: 502 });
  }
}
