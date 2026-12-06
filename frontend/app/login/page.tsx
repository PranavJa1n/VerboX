import type { Metadata } from 'next';
import LoginClient from './LoginClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Log In / Sign Up — VerboX',
  alternates: {
    canonical: '/',
  },
};

export default function LoginPage() {
  const docsUrl = process.env.DOCS_URL || '#';

  return <LoginClient docsUrl={docsUrl} aboutUrl="/about" />;
}
