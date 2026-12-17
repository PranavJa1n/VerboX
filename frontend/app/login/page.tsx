import LoginClient from './LoginClient';
export const metadata = { title: 'Access your workspace | VerboX', robots: { index: false } };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; next?: string }>;
}) {
  const { mode, next } = await searchParams;
  return (
    <LoginClient
      signup={mode === 'signup'}
      destination={next === 'student' ? '/billing?student=1' : next === 'billing' ? '/billing' : '/'}
    />
  );
}
