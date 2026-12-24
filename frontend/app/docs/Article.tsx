import { isValidElement, type ReactNode } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import Markdown, { type Components } from 'react-markdown';
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import python from 'highlight.js/lib/languages/python';
import yaml from 'highlight.js/lib/languages/yaml';
import { ArrowLeft, ArrowRight, ChevronDown, ChevronRight, Code2, Link2, List, Terminal } from 'lucide-react';
import { pages, repository, type Guide } from './library';
import { Outline, CopyButton } from './Navigation';
import PolicyDemo from './PolicyDemo';
import s from './docs.module.css';

hljs.registerLanguage('python', python);
hljs.registerLanguage('yaml', yaml);
hljs.registerLanguage('bash', bash);

export function metadataFor(page: Guide): Metadata {
  const title = page.title + ' | VerboX Docs';
  return {
    title,
    description: page.description,
    alternates: { canonical: page.href },
    openGraph: { title, description: page.description, url: page.href, siteName: 'VerboX', type: 'article' },
  };
}

function CodeBlock({ children }: { children?: ReactNode }) {
  if (!isValidElement<{ className?: string; children: string }>(children)) return <pre>{children}</pre>;
  const language = children.props.className?.replace('language-', '') || 'text';
  const text = children.props.children.trimEnd();
  const Icon = language === 'bash' ? Terminal : Code2;
  const label = language === 'bash' ? 'Terminal' : language === 'yaml' ? 'YAML' : 'Python';
  return (
    <div className={s.codeBlock}>
      <div>
        <Icon size={16} />
        {label}
        <CopyButton text={text} />
      </div>
      <pre tabIndex={0} aria-label={label + ' code'}>
        {hljs.getLanguage(language) ? (
          <code dangerouslySetInnerHTML={{ __html: hljs.highlight(text, { language }).value }} />
        ) : (
          <code>{text}</code>
        )}
      </pre>
    </div>
  );
}
const components: Components = {
  pre: CodeBlock,
  a: ({ href, children }) =>
    href?.startsWith('/docs') ? <Link href={href}>{children}</Link> : <a href={href}>{children}</a>,
};

export default function Article({ page }: { page: Guide }) {
  const index = pages.indexOf(page);
  const previous = pages[index - 1];
  const next = pages[index + 1];
  const source = repository + '/blob/main/frontend/content/docs/' + page.slug + '.md';
  return (
    <>
      <main tabIndex={-1} id="content" className={s.article}>
        <div className={s.crumb}>
          <span>{page.group}</span>
          <ChevronRight size={14} />
          {page.name}
          <CopyButton text={page.markdown} page />
        </div>
        <h1>{page.title}</h1>
        <p className={s.lead}>{page.description}</p>
        {index === 0 && (
          <>
            <PolicyDemo />
            <div className={s.start}>
              <Link href="/docs/quickstart">
                Quickstart <ArrowRight size={16} />
              </Link>
              <Link href="/docs/policies">
                Explore policy rules <ArrowRight size={15} />
              </Link>
            </div>
          </>
        )}
        <details className={s.contents}>
          <summary>
            <List size={16} />
            On this page
            <ChevronDown size={16} />
          </summary>
          {page.sections.map(({ id, heading }) => (
            <a key={id} href={'#' + id}>
              {heading}
            </a>
          ))}
        </details>
        {page.sections.map(({ id, heading, body }) => (
          <section key={id} className={s.section}>
            <h2 id={id} tabIndex={-1}>
              <a href={'#' + id}>
                {heading}
                <Link2 size={17} />
              </a>
            </h2>
            <Markdown components={components}>{body}</Markdown>
          </section>
        ))}
        <nav className={s.paging} aria-label="Guide pagination">
          {previous && (
            <Link href={previous.href}>
              <small>
                <ArrowLeft size={14} />
                Previous
              </small>
              {previous.name}
            </Link>
          )}
          {next && (
            <Link href={next.href} rel="next">
              <small>
                Next
                <ArrowRight size={14} />
              </small>
              {next.name}
            </Link>
          )}
        </nav>
      </main>
      <Outline source={source} headings={page.sections.map(({ id, heading }) => ({ id, heading }))} />
    </>
  );
}
