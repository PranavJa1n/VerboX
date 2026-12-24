import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const repository = 'https://github.com/PranavJa1n/VerboX';

const catalog = [
  ['Get started', 'introduction', 'Introduction', 'overview how it works playground'],
  [
    'Get started',
    'quickstart',
    'Quickstart',
    'install installation pip setup getting started first tool tutorial',
  ],
  ['Get started', 'api-keys', 'API keys', 'authentication credentials secrets runtime policy editor'],
  ['Guides', 'policies', 'Policy rules', 'yaml syntax policy as code allow block review guardrails'],
  ['Guides', 'approvals', 'Human approval', 'human in the loop hitl approvals review queue pause resume'],
  ['Guides', 'tracing', 'Tracing and audits', 'trace spans observability logs audit feedback'],
  ['Guides', 'caching', 'Read caching', 'cacheable cache deduplication duplicate calls'],
  ['Integrations', 'langchain', 'LangChain & LangGraph', 'agents graph tool node'],
  ['Reference', 'sdk', 'Python SDK', 'functions decorators python api reference'],
  ['Reference', 'cli', 'Command line', 'cli init push command line'],
  ['Reference', 'credits', 'Credits and billing', 'free student pricing payments top up requests'],
  ['Reference', 'troubleshooting', 'Troubleshooting', 'errors problems help pixos debugging faq'],
];

export const pages = catalog.map(([group, slug, name, aliases]) => {
  const markdown = readFileSync(join(process.cwd(), 'content/docs', slug + '.md'), 'utf8');
  const [intro, ...parts] = markdown.trim().split(/^## /m);
  const [title, description] = intro.slice(2).trim().split(/\n\n/);
  const sections = parts.map((part) => {
    const heading = part.slice(0, part.indexOf('\n'));
    const id = heading
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, '')
      .replaceAll(' ', '-');
    return { id, heading, body: part.slice(heading.length).trim() };
  });
  const href = slug === 'introduction' ? '/docs' : '/docs/' + slug;
  return { group, slug, href, name, aliases, title, description, sections, markdown };
});

export type Guide = (typeof pages)[number];
export type Item = Pick<Guide, 'group' | 'name' | 'slug' | 'href'>;

export const navigation = pages.map(({ group, name, slug, href }) => ({ group, name, slug, href }));

// Build one record per destination. Remove Markdown decoration, but index complete code and errors.
export const entries = pages.flatMap((page) => [
  { id: page.href, page: page.name, title: page.title, body: page.description, aliases: page.aliases },
  ...page.sections.map(({ id, heading, body }) => ({
    id: page.href + '#' + id,
    page: page.name,
    title: heading,
    body: body
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/```\w*|[`*]/g, '')
      .replace(/\s+/g, ' '),
    aliases: '',
  })),
]);
export type Entry = (typeof entries)[number];
