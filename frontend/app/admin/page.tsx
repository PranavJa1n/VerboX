import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Accounts from '@/components/Accounts';

export const metadata = { title: 'Admin portal | VerboX', robots: { index: false } };

export default async function Page() {
  const token = (await cookies()).get('verbox_token')?.value;
  if (!token) redirect('/login');
  const base = process.env.BACKEND_URL?.replace(/\/+$/, '');
  const response =
    base &&
    (await fetch(base + '/auth/me', {
      headers: { Authorization: 'Bearer ' + token },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
    }).catch(() => null));
  if (response && response.status === 401) redirect('/login');
  if (!response || !response.ok) {
    return (
      <main className="work-card m-auto" role="alert">
        Unable to verify admin access.{' '}
        <a className="underline" href="/admin">
          Try again
        </a>
      </main>
    );
  }
  if ((await response.json()).is_admin !== true) redirect('/');
  return <Accounts admin />;
}
