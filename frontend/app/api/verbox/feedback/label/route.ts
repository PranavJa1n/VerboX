import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const backendUrl = process.env.BACKEND_URL?.replace(/\/+$/, '');
  const reviewerDefault = process.env.VERBOX_REVIEWER_NAME || 'reviewer';
  const token = req.cookies.get('verbox_token')?.value;

  if (!backendUrl) {
    return NextResponse.json({ detail: 'BACKEND_URL is not configured in .env' }, { status: 500 });
  }
  if (!token) {
    return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const payload = {
      verdict_id: body.verdict_id,
      reviewer: body.reviewer || reviewerDefault,
      reviewer_verdict: body.reviewer_verdict,
      correction_note: body.correction_note || '',
    };

    const res = await fetch(`${backendUrl}/feedback/label`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { detail: err instanceof Error ? err.message : 'Failed to reach backend' },
      { status: 502 },
    );
  }
}
