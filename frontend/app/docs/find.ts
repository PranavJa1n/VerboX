import MiniSearch from 'minisearch';
import type { Entry } from './library';

const suggestions = [
  '/docs/quickstart',
  '/docs/api-keys',
  '/docs/policies',
  '/docs/approvals',
  '/docs/troubleshooting',
];
const stopWords = new Set('a an the is for to on or in of with and i do my how can what'.split(' '));
const tokenize = (text: string) =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t && !stopWords.has(t));

function makeIndex(entries: Entry[]) {
  const index = new MiniSearch<Entry>({
    fields: ['title', 'page', 'body', 'aliases'],
    tokenize,
    searchOptions: {
      prefix: (term) => term.length >= 2,
      fuzzy: (term) => (term.length >= 5 ? 1 : false),
      boost: { title: 4, aliases: 3, page: 1.5 },
      combineWith: 'AND',
    },
  });
  index.addAll(entries);
  return index;
}

export function createSearch(entries: Entry[]) {
  const records = new Map(entries.map((entry) => [entry.id, entry]));
  const popular = suggestions.map((id) => ({ entry: records.get(id)!, terms: [] as string[] }));
  let index: MiniSearch<Entry> | undefined;

  return (query: string) => {
    const text = query.trim().toLowerCase();
    if (!text) return popular;
    index ??= makeIndex(entries);
    let matches = index.search(text);
    // A transposition counts as two edits. Retry longer words only when the first pass misses.
    if (!matches.length && /[a-z]{6}/.test(text)) {
      matches = index.search(text, { fuzzy: (term) => (term.length >= 6 ? 2 : false) });
    }
    return matches
      .map(({ id, score, terms }) => {
        const entry = records.get(id)!;
        const exact = entry.title.toLowerCase() === text || entry.page.toLowerCase() === text;
        const main = !id.includes('#');
        // Prefer a direct page or heading over a mention in prose or sample code.
        const errorLookup = /error\b|\bexception\b/.test(text) && id.startsWith('/docs/troubleshooting#');
        const weight = (main ? 1.45 : 1) * (exact ? 2 : 1) * (errorLookup ? 4 : 1);
        return { entry, terms, rank: score * weight };
      })
      .sort((a, b) => b.rank - a.rank)
      .slice(0, 10);
  };
}
