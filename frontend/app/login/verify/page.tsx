import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SIGNUP } from '@/lib/oauth';
import VerifyClient from './VerifyClient';
export const metadata = { title: 'Verify your email | VerboX', robots: { index: false } };

export default async function VerifyPage() {
  let email: unknown;
  try {
    email = JSON.parse((await cookies()).get(SIGNUP)?.value || '{}').email;
  } catch {
    // Treated as a missing sign-up.
  }
  if (typeof email !== 'string') redirect('/login?mode=signup');
  return <VerifyClient email={email} />;
}
