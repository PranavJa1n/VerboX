export async function api<T>(path: string, body?: object): Promise<T> {
  const res = await fetch('/api/verbox/' + path, {
    cache: 'no-store',
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    const destination =
      location.pathname === '/billing'
        ? location.search.includes('student')
          ? '?next=student'
          : '?next=billing'
        : '';
    location.replace('/login' + destination);
  }
  if (!res.ok) throw new Error(data.detail || 'Could not sync. Please retry.');
  return data as T;
}

export function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : 'Unable to complete request.';
}

export function utc(value: string) {
  return new Date(/(Z|[+-]\d\d:\d\d)$/.test(value) ? value : value + 'Z').toLocaleString();
}
