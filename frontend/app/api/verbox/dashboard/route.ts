import { NextRequest, NextResponse } from 'next/server';
import type { ProjectItem } from '@/lib/types';

type ProjectList = { items: ProjectItem[]; recent_project?: string | null };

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
  const requested = req.nextUrl.searchParams.get('project');
  const trace = req.nextUrl.searchParams.get('trace_id');
  const section = req.nextUrl.searchParams.get('section');
  const options = {
    cache: 'no-store',
    signal: AbortSignal.timeout(30000),
    headers: { Authorization: 'Bearer ' + token },
  } as const;
  const unavailable = () => NextResponse.json({ online: false }, { status: 502 });
  // Resolve the default before asking for metrics so the first render is already
  // scoped to one project. Explicit selections can fetch everything in parallel.
  const projects = fetch(base + '/projects/', options)
    .then(async (res): Promise<{ status: number; list?: ProjectList }> =>
      res.ok ? { status: res.status, list: await res.json() } : { status: res.status },
    )
    .catch(() => ({ status: 502, list: undefined }));
  let project = requested;
  if (!project) {
    const { status, list } = await projects;
    if (!list) return status === 401 ? unauthorized() : unavailable();
    project = list.recent_project || list.items[0]?.name || null;
  }
  const paths: Record<string, string> = {
    user: 'auth/me',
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
      if (project) url.searchParams.set('project', project);
      if (name === 'approvals' && section !== 'hitl') url.searchParams.set('summary', 'true');
      if (name === 'topology' && trace) {
        url.searchParams.set('trace_id', trace);
        const traceProject = req.nextUrl.searchParams.get('trace_project');
        if (project === 'all' && traceProject) url.searchParams.set('trace_project', traceProject);
      }
      if (name === 'reviewFeed' && req.nextUrl.searchParams.get('reviewed') === 'true') {
        url.searchParams.set('state', 'reviewed');
      }
      try {
        const res = await fetch(url, options);
        if (!res.ok) return { name, status: res.status };
        const value = await res.json();
        return { name, status: 200, value: name === 'approvals' ? value : (value.items ?? value) };
      } catch {
        return { name, status: 502 };
      }
    }),
  );
  const { status, list } = await projects;
  if (status === 401 || entries.some((e) => e.status === 401)) return unauthorized();
  if (!list || entries.some((e) => e.status !== 200)) return unavailable();
  return NextResponse.json({
    authenticated: true,
    online: true,
    project,
    projects: list.items,
    recentProject: list.recent_project ?? null,
    pollIntervalMs: Math.max(5000, Number(process.env.VERBOX_POLL_INTERVAL_MS) || 15000),
    ...Object.fromEntries(entries.map((e) => [e.name, e.value])),
  });
}
