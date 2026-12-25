import 'server-only';

/**
 * Tells the API which visitor a request is for, so its rate limits count people separately.
 * PROXY_SECRET proves the address comes from this server. Vercel replaces any X-Forwarded-For
 * that a visitor sends, so on Vercel the address can be trusted.
 */
export function visitorHeaders(req: { headers: Headers }): Record<string, string> {
  const secret = process.env.PROXY_SECRET?.trim();
  const address = req.headers.get('x-forwarded-for')?.split(',')[0].trim();
  return secret && address ? { 'X-VerboX-Proxy': secret, 'X-VerboX-Client': address } : {};
}
