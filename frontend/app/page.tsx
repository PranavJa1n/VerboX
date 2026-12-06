import { cookies } from 'next/headers';
import Dashboard from '@/components/Dashboard';
import LoginClient from './login/LoginClient';

export const dynamic = 'force-dynamic';

export default function Page() {
  const token = cookies().get('verbox_token')?.value;
  if (!token) {
    const docsUrl = process.env.DOCS_URL || 'https://github.com/PranavJa1n/VerboX#readme';
    return <LoginClient docsUrl={docsUrl} aboutUrl="/about" />;
  }
  return <Dashboard />;
}
