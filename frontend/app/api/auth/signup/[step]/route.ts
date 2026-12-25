import { NextRequest, NextResponse } from 'next/server';
import { backend, destination, sameOrigin, sessionCookie, SIGNUP, signupCookie } from '@/lib/oauth';

/** Finishes a sign-up with its code, or emails a new code. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ step: string }> }) {
  const { step } = await params;
  if (step !== 'verify' && step !== 'resend') {
    return NextResponse.json({ detail: 'Unknown endpoint' }, { status: 404 });
  }
  if (!sameOrigin(req)) return NextResponse.json({ detail: 'Cross-site request denied' }, { status: 403 });
  try {
    const cookie = req.cookies.get(SIGNUP)?.value;
    const { token, next } = JSON.parse(cookie || '{}');
    if (!token) {
      return NextResponse.json({ detail: 'This sign-up has expired. Please start again.' }, { status: 410 });
    }
    const code = step === 'verify' ? { code: (await req.json()).code } : {};
    const res = await backend(req, 'signup/' + step, { token, ...code });
    const data = await res.json();
    if (!res.ok || (step === 'verify' && !data.access_token)) {
      const detail = typeof data.detail === 'string' ? data.detail : 'Enter the 6-digit code from the email.';
      return NextResponse.json({ detail }, { status: res.ok ? 502 : res.status });
    }
    if (step === 'resend') {
      const out = NextResponse.json({ ok: true });
      out.cookies.set(SIGNUP, cookie!, signupCookie);
      return out;
    }
    const out = NextResponse.json({ destination: destination(next) });
    out.cookies.set('verbox_token', data.access_token, sessionCookie);
    out.cookies.set(SIGNUP, '', { ...signupCookie, maxAge: 0 });
    return out;
  } catch {
    return NextResponse.json({ detail: 'VerboX is unavailable. Please try again shortly.' }, { status: 502 });
  }
}
