'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Folder, FolderPlus, Layers3, Plus, Search, X } from 'lucide-react';
import { useDashboard } from '@/lib/dashboard-store';
import s from './ProjectSwitcher.module.css';

const label = (name: string) => (name === 'all' ? 'All projects' : name);

export default function ProjectSwitcher() {
  const { state, selectProject, createProject } = useDashboard();
  const { projects, selectedProject, recentProject } = state;
  const [panel, setPanel] = useState<'picker' | 'create' | null>(null);
  const [search, setSearch] = useState('');
  const [highlight, setHighlight] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const add = useRef<HTMLButtonElement>(null);
  const id = useId();

  const names = projects.map((p) => p.name);
  if (names.length) names.push('all');
  const options = names.filter((name) => label(name).toLowerCase().includes(search.trim().toLowerCase()));
  const active = Math.max(0, options.indexOf(highlight));
  const picking = panel === 'picker';
  const Icon = selectedProject === 'all' ? Layers3 : Folder;

  function close() {
    setPanel(null);
    (picking ? trigger : add).current?.focus();
  }

  function openPicker() {
    setSearch('');
    setHighlight(selectedProject);
    setPanel('picker');
  }

  function choose(name: string) {
    if (name !== selectedProject) selectProject(name);
    close();
  }

  useEffect(() => {
    if (!panel) return;
    function dismiss(e: Event) {
      if (!root.current?.contains(e.target as Node)) setPanel(null);
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [panel]);

  useEffect(() => {
    if (picking) document.getElementById(id + '-' + active)?.scrollIntoView({ block: 'nearest' });
  }, [active, picking, id, search]);

  return (
    <div
      ref={root}
      className={s.root}
      onKeyDown={(event) => {
        if (panel && event.key === 'Escape') {
          event.preventDefault();
          close();
        }
      }}
    >
      <div className={s.control}>
        <button
          type="button"
          className={s.trigger}
          ref={trigger}
          aria-haspopup="dialog"
          aria-label={'Select project, ' + (label(selectedProject) || 'No projects')}
          aria-expanded={picking}
          aria-controls={picking ? id : undefined}
          title={label(selectedProject) || 'Select project'}
          onClick={() => (picking ? close() : openPicker())}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              openPicker();
            }
          }}
        >
          <Icon size={16} />
          <span>{label(selectedProject) || 'No projects'}</span>
          <ChevronDown size={16} />
        </button>
        <button
          type="button"
          ref={add}
          className={s.add}
          title="Create project"
          aria-label="Create project"
          aria-haspopup="dialog"
          aria-controls={panel === 'create' ? id : undefined}
          aria-expanded={panel === 'create'}
          disabled={busy}
          onClick={() => {
            if (panel === 'create') return close();
            setError('');
            setPanel('create');
          }}
        >
          <Plus size={17} />
        </button>
      </div>
      {picking && (
        <div id={id} role="dialog" aria-label="Switch project" className={s.panel}>
          <div className={s.search}>
            <Search size={16} />
            <input
              type="search"
              role="combobox"
              aria-label="Search projects"
              placeholder="Search projects…"
              autoFocus
              autoComplete="off"
              spellCheck={false}
              aria-expanded="true"
              aria-controls={id + '-options'}
              aria-autocomplete="list"
              aria-activedescendant={options.length ? id + '-' + active : undefined}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setHighlight('');
              }}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing || !options.length) return;
                if (event.key === 'Enter') {
                  event.preventDefault();
                  choose(options[active]);
                }
                if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                  event.preventDefault();
                  const step = event.key === 'ArrowDown' ? 1 : -1;
                  setHighlight(options[(active + step + options.length) % options.length]);
                }
              }}
            />
          </div>
          <div className={s.options} id={id + '-options'} role="listbox" aria-label="Projects">
            {options.map((name, index) => {
              const Glyph = name === 'all' ? Layers3 : Folder;
              return (
                <button
                  key={name}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  id={id + '-' + index}
                  aria-selected={selectedProject === name}
                  data-highlighted={index === active}
                  className={name === 'all' ? s.all : undefined}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseMove={() => setHighlight(name)}
                  onClick={() => choose(name)}
                >
                  <Glyph size={16} />
                  <span>{label(name)}</span>
                  {name === recentProject && <small>Latest request</small>}
                  {selectedProject === name && <Check size={16} strokeWidth={2.4} />}
                </button>
              );
            })}
          </div>
          {!options.length && (
            <p role="status">
              {projects.length ? 'No matching projects.' : 'Create a project to get started.'}
            </p>
          )}
          <button
            type="button"
            className={s.newProject}
            onClick={() => {
              setError('');
              setPanel('create');
            }}
          >
            <FolderPlus size={16} />
            Create project
          </button>
        </div>
      )}
      {panel === 'create' && (
        <form
          id={id}
          role="dialog"
          aria-label="Create project"
          className={s.panel}
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            setBusy(true);
            setError('');
            const result = await createProject(String(new FormData(e.currentTarget).get('name')).trim());
            setBusy(false);
            if (result.ok) {
              setPanel(null);
              trigger.current?.focus();
            } else setError(result.error || 'Could not create project.');
          }}
        >
          <div className={s.formTitle}>
            <label htmlFor={id + '-name'}>Project name</label>
            <button type="button" aria-label="Close" onClick={close}>
              <X size={16} />
            </button>
          </div>
          <input
            id={id + '-name'}
            className="work-field"
            name="name"
            placeholder="my-project"
            required
            autoFocus
            pattern="[a-zA-Z0-9_\-]+"
            maxLength={60}
            autoComplete="off"
            disabled={busy}
          />
          {error && <p role="alert">{error}</p>}
          <button type="submit" className="work-btn" disabled={busy}>
            {busy ? 'Creating…' : 'Create project'}
          </button>
        </form>
      )}
    </div>
  );
}
