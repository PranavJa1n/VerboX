import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const backendUrl = process.env.BACKEND_URL?.replace(/\/+$/, '');
  const token = req.cookies.get('verbox_token')?.value;

  if (!token) {
    return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
  }
  if (!backendUrl) {
    return NextResponse.json({ detail: 'BACKEND_URL is not configured' }, { status: 500 });
  }

  try {
    const res = await fetch(`${backendUrl}/projects/`, {
      cache: 'no-store',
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

export async function POST(req: NextRequest) {
  const backendUrl = process.env.BACKEND_URL?.replace(/\/+$/, '');
  const token = req.cookies.get('verbox_token')?.value;

  if (!token) {
    return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
  }
  if (!backendUrl) {
    return NextResponse.json({ detail: 'BACKEND_URL is not configured' }, { status: 500 });
  }

  try {
    const body = await req.json();
    const res = await fetch(`${backendUrl}/projects/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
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
