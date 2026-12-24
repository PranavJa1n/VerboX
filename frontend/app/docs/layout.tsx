import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Brand } from '@/components/PublicNav';
import ThemeToggle from '@/components/ThemeToggle';
import { navigation, entries, repository } from './library';
import { Sidebar, MobileNavigation } from './Navigation';
import Search from './Search';
import s from './docs.module.css';

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={s.docs}>
      <a className={s.skip} href="#content">
        Skip to content
      </a>
      <header className={s.header}>
        <div className={s.bar}>
          <div className={s.brand}>
            <MobileNavigation items={navigation} />
            <Brand />
            <span>/</span>
            <Link href="/docs">Docs</Link>
          </div>
          <Search entries={entries} />
          <div className={s.actions}>
            <a className={s.github} href={repository}>
              GitHub <ArrowUpRight size={14} />
            </a>
            <ThemeToggle />
            <a className={s.appLink} href="/dashboard">
              Dashboard <ArrowUpRight size={15} />
            </a>
          </div>
        </div>
      </header>
      <div className={s.columns}>
        <aside className={s.rail}>
          <Sidebar items={navigation} />
        </aside>
        {children}
      </div>
    </div>
  );
}
