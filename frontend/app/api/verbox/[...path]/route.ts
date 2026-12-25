import { NextRequest, NextResponse } from 'next/server';
import { visitorHeaders } from '@/lib/visitor';

type Context = { params: Promise<{ path: string[] }> };
const reads = /^(auth\/me|projects|billing|billing\/admin|approvals|feedback\/review)$/;
const writes =
  /^(auth\/(login|logout|signup|api-key|policy-key|activity|admin-role|forgot-password|reset-password|admin\/reset-link)|projects|feedback\/label|billing\/(requests|admin\/users)|(?:billing\/admin|approvals)\/[a-f0-9]{32})$/;
const cookie = {
  httpOnly: true,
  sameSite: 'lax',
  path: '/',
  secure: process.env.NODE_ENV === 'production',
} as const;

async function handle(req: NextRequest, { params }: Context) {
  const path = (await params).path.join('/');
  const post = req.method === 'POST';
  if (!(post ? writes : reads).test(path)) {
    return NextResponse.json({ detail: 'Unknown endpoint' }, { status: 404 });
  }
  if (post && req.headers.get('origin') !== req.nextUrl.protocol + '//' + req.headers.get('host')) {
    return NextResponse.json({ detail: 'Cross-site request denied' }, { status: 403 });
  }
  const token = req.cookies.get('verbox_token')?.value;
  const base = process.env.BACKEND_URL?.replace(/\/+$/, '');
  if (path === 'auth/logout') {
    if (token && base) {
      await fetch(base + '/auth/logout', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
        headers: { Authorization: 'Bearer ' + token },
      }).catch(() => undefined);
    }
    const res = NextResponse.json({ ok: true });
    res.cookies.set('verbox_token', '', { ...cookie, maxAge: 0 });
    return res;
  }
  const signIn = path === 'auth/login' || path === 'auth/signup';
  // Signing in and password recovery work without a session and never send one upstream.
  const open = signIn || path === 'auth/forgot-password' || path === 'auth/reset-password';
  if (!open && !token) return NextResponse.json({ detail: 'Please log in' }, { status: 401 });
  if (!base) return NextResponse.json({ detail: 'Service unavailable' }, { status: 503 });

  try {
    const body = post ? await req.text() : undefined;
    if (body && body.length > 8192) return NextResponse.json({ detail: 'Input too long' }, { status: 413 });
    const upstream = await fetch(base + '/' + path + (path === 'projects' ? '/' : '') + req.nextUrl.search, {
      method: req.method,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
      headers: {
        'Content-Type': 'application/json',
        ...(open ? visitorHeaders(req) : {}),
        ...(!open ? { Authorization: 'Bearer ' + token } : {}),
      },
      body,
    });
    if (upstream.status >= 500) throw new Error();
    const data = await upstream.json();
    if (!upstream.ok) {
      const res = NextResponse.json(
        { detail: typeof data.detail === 'string' ? data.detail : 'Check your input.' },
        { status: upstream.status },
      );
      if (upstream.status === 401 && !open) res.cookies.delete('verbox_token');
      return res;
    }
    if (signIn) {
      if (!data.access_token) throw new Error();
      const res = NextResponse.json({ user: data.user }, { status: upstream.status });
      res.cookies.set('verbox_token', data.access_token, { ...cookie, maxAge: 43200 });
      return res;
    }
    return NextResponse.json(path === 'auth/me' ? { authenticated: true, user: data } : data, {
      status: upstream.status,
    });
  } catch {
    return NextResponse.json({ detail: 'VerboX is unavailable. Please try again shortly.' }, { status: 502 });
  }
}

export { handle as GET, handle as POST };
