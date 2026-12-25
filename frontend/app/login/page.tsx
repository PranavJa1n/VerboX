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
      providers={await enabledProviders()}
      next={next === 'student' || next === 'billing' ? next : undefined}
      oauthError={error}
      destination={next === 'student' ? '/billing?student=1' : next === 'billing' ? '/billing' : '/'}
    />
  );
}
