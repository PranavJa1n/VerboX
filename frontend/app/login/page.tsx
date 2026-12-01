import LoginClient from './LoginClient';

export const dynamic = 'force-dynamic';

export default function LoginPage() {
  const docsUrl = process.env.DOCS_URL || '#';
  const aboutUrl = process.env.ABOUT_US_URL || '#';

  return <LoginClient docsUrl={docsUrl} aboutUrl={aboutUrl} />;
}
