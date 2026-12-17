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
  return <AboutClient />;
}
