import { NextRequest, NextResponse } from 'next/server';
import { backend, destination, flowCookie, LINK, sessionCookie } from '@/lib/oauth';

export async function POST(req: NextRequest) {
  if (req.headers.get('origin') !== req.nextUrl.protocol + '//' + req.headers.get('host')) {
    return NextResponse.json({ detail: 'Cross-site request denied' }, { status: 403 });
  }
  try {
    const { password } = await req.json();
    const { token, next } = JSON.parse(req.cookies.get(LINK)?.value || '{}');
    if (!token) {
      return NextResponse.json(
        { detail: 'This request has expired. Start again from the login page.' },
        { status: 400 },
      );
    }
    const res = await backend(req, 'link', { token, password });
    const data = await res.json();
    if (!res.ok || !data.access_token) {
      const detail = typeof data.detail === 'string' ? data.detail : 'Check your password and try again.';
      return NextResponse.json({ detail }, { status: res.ok ? 502 : res.status });
    }
    const out = NextResponse.json({ destination: destination(next) });
    out.cookies.set('verbox_token', data.access_token, sessionCookie);
    out.cookies.set(LINK, '', { ...flowCookie, maxAge: 0 });
    return out;
  } catch {
    return NextResponse.json({ detail: 'VerboX is unavailable. Please try again shortly.' }, { status: 502 });
  }
}
