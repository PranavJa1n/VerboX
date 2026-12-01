import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const backendUrl = process.env.BACKEND_URL?.replace(/\/+$/, '');
  const token = req.cookies.get('verbox_token')?.value;

  if (!backendUrl) {
    return NextResponse.json({ detail: 'BACKEND_URL is not configured in .env' }, { status: 500 });
  }
  if (!token) {
    return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
  }

  try {
    const res = await fetch(`${backendUrl}/auth/api-key`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { detail: err instanceof Error ? err.message : 'Backend unreachable' },
      { status: 502 },
    );
  }
}
