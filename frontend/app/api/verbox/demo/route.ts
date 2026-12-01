import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const backendUrl = process.env.BACKEND_URL?.replace(/\/+$/, '');

  if (!backendUrl) {
    return NextResponse.json({ detail: 'BACKEND_URL is not configured in .env' }, { status: 500 });
  }

  try {
    const body = await req.json();
    const { step, payload, trace_id, api_key } = body as {
      step: 'evaluate' | 'trace' | 'complete';
      payload?: Record<string, unknown>;
      trace_id?: string;
      api_key?: string;
    };

    let targetUrl = '';
    if (step === 'evaluate') {
      targetUrl = `${backendUrl}/evaluate/`;
    } else if (step === 'trace') {
      targetUrl = `${backendUrl}/traces/`;
    } else if (step === 'complete' && trace_id) {
      targetUrl = `${backendUrl}/traces/${encodeURIComponent(trace_id)}/complete`;
    } else {
      return NextResponse.json({ detail: 'Invalid demo proxy step' }, { status: 400 });
    }

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (api_key) {
      headers['X-API-Key'] = api_key;
    }

    const res = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: step === 'complete' ? undefined : JSON.stringify(payload ?? {}),
    });

    const data = await res.json().catch(() => ({}));
    return NextResponse.json({ ok: res.ok, status: res.status, data }, { status: res.ok ? 200 : res.status });
  } catch (err) {
    return NextResponse.json(
      { detail: err instanceof Error ? err.message : 'Failed to reach backend' },
      { status: 502 },
    );
  }
}
