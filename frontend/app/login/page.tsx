import { enabledProviders } from '@/lib/oauth';
import LoginClient from './LoginClient';
export const metadata = { title: 'Access your workspace | VerboX', robots: { index: false } };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; next?: string; error?: string }>;
}) {
  const { mode, next, error } = await searchParams;
  return (
    <LoginClient
      signup={mode === 'signup'}
      // Not awaited: the form appears at once, even while the API is starting up.
      providers={enabledProviders()}
      next={next === 'student' || next === 'billing' ? next : undefined}
      oauthError={error}
      destination={next === 'student' ? '/billing?student=1' : next === 'billing' ? '/billing' : '/'}
    />
  );
}
