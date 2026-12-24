'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  Braces,
  Check,
  Coins,
  Copy,
  Database,
  FileText,
  KeyRound,
  LifeBuoy,
  List,
  Menu,
  Network,
  Package,
  Rocket,
  ShieldCheck,
  Terminal,
  UserRoundCheck,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { Item } from './library';
import s from './docs.module.css';

const icons: Record<string, LucideIcon> = {
  introduction: BookOpen,
  quickstart: Rocket,
  'api-keys': KeyRound,
  policies: ShieldCheck,
  approvals: UserRoundCheck,
  tracing: Activity,
  caching: Database,
  langchain: Network,
  sdk: Braces,
  cli: Terminal,
  credits: Coins,
  troubleshooting: LifeBuoy,
};

export function Sidebar({ items }: { items: Item[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Documentation" className={s.sideNav}>
      {Array.from(new Set(items.map((i) => i.group))).map((group) => (
        <div key={group}>
          <h2>{group}</h2>
          {items
            .filter((item) => item.group === group)
            .map(({ href, name, slug }) => {
              const Icon = icons[slug];
              return (
                <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}>
                  <Icon size={16} />
                  {name}
                </Link>
              );
            })}
        </div>
      ))}
      <a className={s.package} href="https://pypi.org/project/verbox/">
        <Package size={16} />
        VerboX on PyPI
        <ArrowUpRight size={14} />
      </a>
      <a className={s.mobileApp} href="/dashboard">
        Dashboard <ArrowUpRight size={15} />
      </a>
    </nav>
  );
}

export function MobileNavigation({ items }: { items: Item[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        className={s.menu}
        aria-label="Open documentation menu"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Menu size={21} />
      </button>
      <dialog
        ref={dialog}
        className={s.drawer}
        aria-label="Documentation menu"
        onClick={(e) => {
          if (e.target === dialog.current || (e.target as Element).closest('a')) dialog.current?.close();
        }}
      >
        <div>
          <div className={s.drawerTitle}>
            Documentation
            <button aria-label="Close menu" onClick={() => dialog.current?.close()}>
              <X size={20} />
            </button>
          </div>
          <Sidebar items={items} />
        </div>
      </dialog>
    </>
  );
}

export function Outline({
  headings,
  source,
}: {
  headings: { id: string; heading: string }[];
  source: string;
}) {
  const [active, setActive] = useState(headings[0].id);
  useEffect(() => {
    const elements = headings.map((h) => document.getElementById(h.id)!);
    const update = () => {
      const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      const current = bottom
        ? elements.at(-1)
        : elements.filter((el) => el.getBoundingClientRect().top <= 150).at(-1);
      setActive((current ?? elements[0]).id);
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, { passive: true });
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update);
    };
  }, [headings]);

  return (
    <aside className={s.outline}>
      <h2>
        <List size={16} />
        On this page
      </h2>
      <nav aria-label="On this page">
        {headings.map(({ id, heading }) => (
          <a href={'#' + id} key={id} aria-current={id === active ? 'location' : undefined}>
            {heading}
          </a>
        ))}
      </nav>
      <a className={s.source} href={source}>
        <FileText size={15} />
        View source
        <ArrowUpRight size={13} />
      </a>
    </aside>
  );
}

export function CopyButton({ text, page = false }: { text: string; page?: boolean }) {
  const [state, setState] = useState<'ready' | 'copied' | 'error'>('ready');
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const label =
    state === 'copied' ? 'Copied' : state === 'error' ? 'Copy failed' : page ? 'Copy page' : 'Copy code';
  return (
    <button
      className={page ? s.copyPage : s.copyCode}
      aria-label={label}
      title={page ? 'Copy page as Markdown' : label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setState('copied');
        } catch {
          setState('error');
        }
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setState('ready'), 2000);
      }}
    >
      {state === 'copied' ? <Check size={15} /> : <Copy size={15} />}
      <span aria-live="polite" className={!page && state === 'ready' ? 'sr-only' : undefined}>
        {label}
      </span>
    </button>
  );
}
