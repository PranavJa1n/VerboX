import { NextRequest } from 'next/server';
import { backend, destination, FLOW, flowCookie, go, LINK, sessionCookie } from '@/lib/oauth';

export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const query = req.nextUrl.searchParams;
  const finish = (location: string) => {
    const out = go(location);
    out.cookies.set(FLOW, '', { ...flowCookie, maxAge: 0 });
    return out;
  };
  let flow: { provider?: string; state?: string; verifier?: string; next?: string | null; terms?: boolean } = {};
  try {
    flow = JSON.parse(req.cookies.get(FLOW)?.value || '{}');
  } catch {
    // Treated below as a sign-in that this browser did not start.
  }
  // Only finish a sign-in that this same browser started.
  if (!flow.state || flow.state !== query.get('state') || flow.provider !== provider) {
    return finish('/login?error=failed');
  }
  if (query.get('error') === 'access_denied') return finish('/login?error=cancelled');
  const code = query.get('code');
  if (!code) return finish('/login?error=failed');

  try {
    const res = await backend(req, 'oauth/callback', {
      provider,
      code,
      code_verifier: flow.verifier,
      terms: flow.terms === true,
    });
    if (res.status === 409) return finish('/login?error=email');
    if (res.status === 429) return finish('/login?error=busy');
    if (!res.ok) return finish('/login?error=' + (res.status >= 500 ? 'unavailable' : 'failed'));
    const data = await res.json();
    if (data.terms_required) {
      return finish('/login?mode=signup&error=terms' + (flow.next ? '&next=' + encodeURIComponent(flow.next) : ''));
    }
    if (data.link_token) {
      const out = finish('/login/connect?provider=' + provider);
      out.cookies.set(LINK, JSON.stringify({ token: data.link_token, next: flow.next }), flowCookie);
      return out;
    }
    if (!data.access_token) return finish('/login?error=failed');
    const out = finish(destination(flow.next));
    out.cookies.set('verbox_token', data.access_token, sessionCookie);
    return out;
  } catch {
    return finish('/login?error=unavailable');
  }
}
