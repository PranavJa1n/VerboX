import LoginClient from './LoginClient';

export const dynamic = 'force-dynamic';

export default function LoginPage() {
  const docsUrl = process.env.DOCS_URL || '#';

  return <LoginClient docsUrl={docsUrl} aboutUrl="/about" />;
}
