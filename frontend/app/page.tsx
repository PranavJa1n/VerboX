import { cookies } from 'next/headers';
import Dashboard from '@/components/Dashboard';
import Home from '@/components/Home';

export default async function Page() {
  const token = (await cookies()).get('verbox_token')?.value;
  return token ? <Dashboard /> : <Home />;
}
