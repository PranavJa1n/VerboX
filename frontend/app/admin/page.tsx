import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Accounts from '@/components/Accounts';

export const metadata = { title: 'Credit requests | VerboX', robots: { index: false } };

export default async function Page() {
  if (!(await cookies()).has('verbox_token')) redirect('/login');
  return <Accounts admin />;
}
