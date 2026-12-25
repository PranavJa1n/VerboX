import ConnectClient from './ConnectClient';
export const metadata = { title: 'Connect your account | VerboX', robots: { index: false } };

export default async function ConnectPage({ searchParams }: { searchParams: Promise<{ provider?: string }> }) {
  const { provider } = await searchParams;
  return <ConnectClient name={provider === 'github' ? 'GitHub' : 'Google'} />;
}
