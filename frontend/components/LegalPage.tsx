import type { ReactNode } from 'react';
import { PublicFooter, PublicNav } from '@/components/PublicNav';

export const CONTACT = 'akshatguptamtr@gmail.com';
export const UPDATED = '26 December 2026';

export function Contact() {
  return <a href={'mailto:' + CONTACT}>{CONTACT}</a>;
}

export function LegalPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="vx-public">
      <PublicNav />
      <main className="vx-width vx-legal">
        <h1>{title}</h1>
        <p className="vx-legal-date">Last updated {UPDATED}</p>
        <p>{intro}</p>
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
