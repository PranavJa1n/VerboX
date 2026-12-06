import type { Metadata } from 'next';
import AboutClient from './AboutClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'About Us — VerboX',
  alternates: {
    canonical: '/about',
  },
};

export default function AboutPage() {
  const docsUrl = process.env.DOCS_URL || '#';
  const initialIndex = Math.floor(Math.random() * 3);
  return <AboutClient docsUrl={docsUrl} initialIndex={initialIndex} />;
}
