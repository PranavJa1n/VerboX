import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Accounts from '@/components/Accounts';

export const metadata = { title: 'Billing | VerboX', robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ student?: string }> }) {
  const student = (await searchParams).student === '1';
  if (!(await cookies()).has('verbox_token')) redirect('/login?next=' + (student ? 'student' : 'billing'));
  return <Accounts student={student} />;
}
