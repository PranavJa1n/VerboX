import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

async function fetchJson(url: string, token: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      signal: controller.signal,
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      const err = new Error('UNAUTHORIZED');
      (err as Error & { status?: number }).status = 401;
      throw err;
    }
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status}: ${errText || res.statusText}`);
    }
    return await res.json();
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(`Timeout after 12s calling ${url}`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(req: NextRequest) {
  const backendUrl = process.env.BACKEND_URL?.replace(/\/+$/, '');
  const pollIntervalMs = Number(process.env.VERBOX_POLL_INTERVAL_MS || '5000') || 5000;
  const reviewerDefault = process.env.VERBOX_REVIEWER_NAME || 'reviewer';
  const token = req.cookies.get('verbox_token')?.value;
  const traceIdParam = req.nextUrl.searchParams.get('trace_id');
  const projectParam = req.nextUrl.searchParams.get('project');
  const hasProject = Boolean(projectParam && projectParam !== 'all');
  const projSuffix = hasProject ? `project=${encodeURIComponent(projectParam!)}` : '';

  if (!token) {
    return NextResponse.json({
      authenticated: false,
      online: true,
      pollIntervalMs,
      reviewerDefault,
      user: null,
      stats: { blocks: 0, saved: 0, flags: 0, review: 0, pending: 0 },
      verdicts: [],
      trustScores: [],
      contradictions: [],
      topology: null,
      reviewFeed: [],
      agreementMetrics: null,
    }, { status: 401 });
  }

  if (!backendUrl) {
    return NextResponse.json({
      authenticated: true,
      online: false,
      error: 'BACKEND_URL is not configured in .env',
      pollIntervalMs,
      reviewerDefault,
      user: null,
      stats: { blocks: 0, saved: 0, flags: 0, review: 0, pending: 0 },
      verdicts: [],
      trustScores: [],
      contradictions: [],
      topology: null,
      reviewFeed: [],
      agreementMetrics: null,
    });
  }

  try {
    const appendProj = (base: string) => {
      if (!projSuffix) return base;
      return base.includes('?') ? `${base}&${projSuffix}` : `${base}?${projSuffix}`;
    };

    const topoBase = traceIdParam
      ? `${backendUrl}/metrics/topology?trace_id=${encodeURIComponent(traceIdParam)}`
      : `${backendUrl}/metrics/topology`;

    const [meRes, projectsRes, statsRes, verdictsRes, trustRes, contradictionsRes, topoRes, reviewRes, agreementRes] = await Promise.allSettled([
      fetchJson(`${backendUrl}/auth/me`, token),
      fetchJson(`${backendUrl}/projects/`, token),
      fetchJson(appendProj(`${backendUrl}/metrics/stats`), token),
      fetchJson(appendProj(`${backendUrl}/metrics/verdicts?limit=50`), token),
      fetchJson(appendProj(`${backendUrl}/metrics/trust-scores`), token),
      fetchJson(appendProj(`${backendUrl}/metrics/contradictions?limit=50`), token),
      fetchJson(appendProj(topoBase), token),
      fetchJson(appendProj(`${backendUrl}/feedback/review?limit=50`), token),
      fetchJson(appendProj(`${backendUrl}/feedback/metrics`), token),
    ]);

    if (
      meRes.status === 'rejected' &&
      (meRes.reason as { status?: number })?.status === 401
    ) {
      return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
    }

    const anyFulfilled = [meRes, projectsRes, statsRes, verdictsRes, trustRes, contradictionsRes, topoRes, reviewRes, agreementRes].some(
      (r) => r.status === 'fulfilled',
    );

    if (!anyFulfilled) {
      return NextResponse.json({
        authenticated: true,
        online: false,
        pollIntervalMs,
        reviewerDefault,
        user: null,
        stats: { blocks: 0, saved: 0, flags: 0, review: 0, pending: 0 },
        verdicts: [],
        trustScores: [],
        contradictions: [],
        topology: null,
        reviewFeed: [],
        agreementMetrics: null,
      });
    }

    const user = meRes.status === 'fulfilled' ? meRes.value : null;
    const projects = projectsRes.status === 'fulfilled' ? projectsRes.value.items ?? [] : [];
    const stats =
      statsRes.status === 'fulfilled'
        ? statsRes.value
        : { blocks: 0, saved: 0, flags: 0, review: 0, pending: 0 };
    const verdicts = verdictsRes.status === 'fulfilled' ? verdictsRes.value.items ?? [] : [];
    const trustScores = trustRes.status === 'fulfilled' ? trustRes.value.items ?? [] : [];
    const contradictions = contradictionsRes.status === 'fulfilled' ? contradictionsRes.value.items ?? [] : [];
    const topology = topoRes.status === 'fulfilled' ? topoRes.value : null;
    const reviewFeed = reviewRes.status === 'fulfilled' ? reviewRes.value.items ?? [] : [];
    const agreementMetrics = agreementRes.status === 'fulfilled' ? agreementRes.value : null;

    return NextResponse.json({
      authenticated: true,
      online: true,
      pollIntervalMs,
      reviewerDefault,
      user,
      projects,
      stats,
      verdicts,
      trustScores,
      contradictions,
      topology,
      reviewFeed,
      agreementMetrics,
    });
  } catch {
    return NextResponse.json({
      authenticated: true,
      online: false,
      pollIntervalMs,
      reviewerDefault,
      user: null,
      stats: { blocks: 0, saved: 0, flags: 0, review: 0, pending: 0 },
      verdicts: [],
      trustScores: [],
      contradictions: [],
      topology: null,
      reviewFeed: [],
      agreementMetrics: null,
    });
  }
}
