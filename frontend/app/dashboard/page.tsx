import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

// Static public pages can link to the dashboard without reading a session cookie.
export default async function DashboardLink() {
  redirect((await cookies()).get('verbox_token')?.value ? '/' : '/login');
}
