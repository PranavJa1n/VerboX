'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, BookOpen, CornerDownLeft, Hash, Search as Magnifier, X } from 'lucide-react';
import { createSearch } from './find';
import type { Entry } from './library';
import s from './docs.module.css';

function snippet(body: string, terms: string[]) {
  const lower = body.toLowerCase();
  const hits = terms.map((t) => lower.indexOf(t)).filter((i) => i >= 0);
  const start = hits.length ? Math.max(0, Math.min(...hits) - 35) : 0;
  const excerpt =
    (start ? '…' : '') + body.slice(start, start + 116).trim() + (body.length > start + 116 ? '…' : '');
  if (!terms.length) return excerpt;
  // Terms come from the alphanumeric tokenizer, never a user-supplied expression.
  return excerpt
    .split(new RegExp('(' + terms.join('|') + ')', 'ig'))
    .map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part));
}

export default function Search({ entries }: { entries: Entry[] }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [shortcut, setShortcut] = useState('Ctrl K');
  const find = useMemo(() => createSearch(entries), [entries]);

  function open() {
    setQuery('');
    setActive(0);
    dialog.current?.showModal();
    input.current?.focus();
  }

  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setShortcut('⌘ K');
    const handler = (e: KeyboardEvent) => {
      if (e.isComposing || e.altKey) return;
      const command = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k';
      const slash =
        e.key === '/' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !(e.target as Element)?.closest('input,textarea,select,[contenteditable]');
      if (!command && !slash) return;
      if (document.querySelector('dialog[open]') && !dialog.current?.open) return;
      e.preventDefault();
      if (dialog.current?.open) input.current?.select();
      else open();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const search = query.trim();
  const results = useMemo(() => find(search), [find, search]);

  function choose(id: string) {
    dialog.current?.close();
    router.push(id);
  }

  function select(index: number) {
    setActive(index);
    document.getElementById('doc-result-' + index)?.scrollIntoView({ block: 'nearest' });
  }

  return (
    <>
      <button
        className={s.searchTrigger}
        aria-label="Search documentation"
        aria-haspopup="dialog"
        onClick={open}
      >
        <Magnifier size={17} />
        <span>Search documentation...</span>
        <kbd>{shortcut}</kbd>
      </button>
      <dialog
        className={s.palette}
        ref={dialog}
        aria-label="Search documentation"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div>
          <div className={s.searchField}>
            <Magnifier size={20} />
            <input
              ref={input}
              placeholder="Search guides, commands, errors..."
              role="combobox"
              aria-label="Search documentation"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-autocomplete="list"
              aria-controls="doc-results"
              aria-expanded="true"
              aria-activedescendant={results.length ? 'doc-result-' + active : undefined}
              value={query}
              maxLength={180}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
                document.getElementById('doc-results')?.scrollTo(0, 0);
              }}
              onKeyDown={(e) => {
                if (!results.length || e.nativeEvent.isComposing) return;
                if (e.key === 'Enter') {
                  e.preventDefault();
                  choose(results[active].entry.id);
                }
                if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                  e.preventDefault();
                  select((active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
                }
              }}
            />
            <button aria-label="Close search" onClick={() => dialog.current?.close()}>
              <X size={19} />
            </button>
          </div>
          <div className={s.resultTitle} aria-live="polite">
            {!search ? 'Popular guides' : results.length ? 'Search results' : 'No matches found'}
          </div>
          <div role="listbox" aria-label="Guides and sections" id="doc-results" className={s.results}>
            {results.map(({ entry, terms }, i) => {
              const section = entry.id.includes('#');
              return (
                <div
                  key={entry.id}
                  id={'doc-result-' + i}
                  role="option"
                  aria-selected={active === i}
                  onMouseMove={() => setActive(i)}
                  onClick={() => choose(entry.id)}
                >
                  {section ? <Hash size={17} /> : <BookOpen size={17} />}
                  <div>
                    <strong>
                      {section && <small>{entry.page} / </small>}
                      {entry.title}
                    </strong>
                    {search && <p>{snippet(entry.body, terms)}</p>}
                  </div>
                  {active === i && <CornerDownLeft size={15} />}
                </div>
              );
            })}
          </div>
          {!results.length && (
            <div className={s.empty}>
              Try a shorter phrase, or search for{' '}
              {['policy', 'approval', 'API keys'].map((term) => (
                <button
                  key={term}
                  onClick={() => {
                    setQuery(term);
                    input.current?.focus();
                  }}
                >
                  {term}
                </button>
              ))}
            </div>
          )}
          <footer>
            <ArrowUp size={13} />
            <ArrowDown size={13} />
            Navigate <CornerDownLeft size={13} />
            Open <kbd>Esc</kbd>Close
          </footer>
        </div>
      </dialog>
    </>
  );
}
