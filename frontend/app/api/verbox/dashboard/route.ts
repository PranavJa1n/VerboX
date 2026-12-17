import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const token = req.cookies.get('verbox_token')?.value;
  const base = process.env.BACKEND_URL?.replace(/\/+$/, '');
  const unauthorized = () => {
    const response = NextResponse.json({ authenticated: false }, { status: 401 });
    response.cookies.delete('verbox_token');
    return response;
  };
  if (!token) return unauthorized();
  if (!base) return NextResponse.json({ online: false }, { status: 503 });
  const project = req.nextUrl.searchParams.get('project') || 'all';
  const trace = req.nextUrl.searchParams.get('trace_id');
  const section = req.nextUrl.searchParams.get('section');
  const paths: Record<string, string> = {
    user: 'auth/me',
    projects: 'projects/',
    stats: 'metrics/stats',
    approvals: 'approvals',
  };
  if (section === 'hitl') {
    paths.reviewFeed = 'feedback/review';
    paths.agreementMetrics = 'feedback/metrics';
  } else if (section === 'swarm') {
    paths.topology = 'metrics/topology';
    paths.contradictions = 'metrics/contradictions';
  } else {
    paths.verdicts = 'metrics/verdicts';
    if (section !== 'policy') paths.trustScores = 'metrics/trust-scores';
  }
  const entries = await Promise.all(
    Object.entries(paths).map(async ([name, path]) => {
      const url = new URL(base + '/' + path);
      url.searchParams.set('project', project);
      if (name === 'approvals' && section !== 'hitl') url.searchParams.set('summary', 'true');
      if (name === 'topology' && trace) url.searchParams.set('trace_id', trace);
      if (name === 'reviewFeed' && req.nextUrl.searchParams.get('reviewed') === 'true') {
        url.searchParams.set('state', 'reviewed');
      }
      try {
        const res = await fetch(url, {
          cache: 'no-store',
          signal: AbortSignal.timeout(30000),
          headers: { Authorization: 'Bearer ' + token },
        });
        if (!res.ok) return { name, status: res.status };
        const value = await res.json();
        return { name, status: 200, value: name === 'approvals' ? value : (value.items ?? value) };
      } catch {
        return { name, status: 502 };
      }
    }),
  );
  if (entries.some((e) => e.status === 401)) return unauthorized();
  if (entries.some((e) => e.status !== 200)) return NextResponse.json({ online: false }, { status: 502 });
  return NextResponse.json({
    authenticated: true,
    online: true,
    pollIntervalMs: Math.max(5000, Number(process.env.VERBOX_POLL_INTERVAL_MS) || 15000),
    ...Object.fromEntries(entries.map((e) => [e.name, e.value])),
  });
}
