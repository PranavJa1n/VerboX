import assert from 'node:assert/strict';
import { test } from 'node:test';
import { entries, pages } from '../app/docs/library.ts';
import { createSearch } from '../app/docs/find.ts';

test('each index entry has a unique destination and every internal guide link resolves', () => {
  const destinations = new Set(entries.map((e) => e.id));
  assert.equal(destinations.size, entries.length);
  for (const page of pages) {
    assert.ok(page.title && page.description && page.sections.length, page.slug);
    assert.ok(
      page.sections.every((s) => s.id && s.body),
      page.slug,
    );
    for (const [, target] of page.markdown.matchAll(/\]\((\/docs[^)]*)\)/g)) {
      assert.ok(destinations.has(target), page.slug + ' links to missing ' + target);
    }
  }
});

const find = createSearch(entries);

test('search finds guides, sections, aliases and misspellings', () => {
  for (const [query, id] of [
    ['pip install', '/docs#install-the-sdk'],
    ['verbox push', '/docs/cli#verbox-push'],
    ['student credits', '/docs/credits#student-credits'],
    ['@guard', '/docs/sdk#guard'],
    ['LangGraph', '/docs/langchain'],
    ['HITL', '/docs/approvals'],
    ['aproval', '/docs/approvals'],
    ['polciy', '/docs/policies'],
    ['guard timeout', '/docs/troubleshooting#no-valid-decision'],
  ])
    assert.equal(find(query)[0]?.entry.id, id, query);
});

test('SDK exceptions open the relevant troubleshooting sections', () => {
  for (const [query, anchor] of [
    ['PolicyBlockedError', 'missing-tool-policy'],
    ['Push a policy for this tool and project first.', 'missing-tool-policy'],
    ["TypeError: guard() got an unexpected keyword argument 'cacheable'", 'unexpected-keyword-argument'],
    ['402', 'missing-traces'],
  ])
    assert.equal(find(query)[0]?.entry.id, '/docs/troubleshooting#' + anchor, query);
});

test('empty queries offer working shortcuts and unknown terms have no results', () => {
  assert.ok(find(' ').length && find(' ').every((r) => r.entry?.id));
  assert.deepEqual(find('qzxwvuabcdefg'), []);
});
