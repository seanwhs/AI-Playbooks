// SearchPalette — Cmd/Ctrl+K command palette (§4). React 19 useTransition
// keeps filtering non-blocking. Implemented in-house (documented deviation:
// `cmdk` unused; zero extra runtime deps beyond the allowlist).

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { allLessonMetas } from '../../data/tracks';
import { SOURCE_REGISTRY } from '../../data/sources';
import { GLOSSARY } from '../../data/glossary';
import { TRIAGE } from '../../data/triage';
import { cn } from '../../lib/utils';

export interface SearchPaletteProps {
  open: boolean;
  onClose: () => void;
}

interface Result {
  kind: 'lesson' | 'source' | 'term' | 'pattern';
  id: string;
  title: string;
  detail: string;
  to: string;
}

function search(query: string): Result[] {
  const q = query.trim().toLowerCase();
  const lessons: Result[] = allLessonMetas().map((m) => ({
    kind: 'lesson',
    id: m.id,
    title: m.title,
    detail: `${m.stub === true ? 'stub · ' : ''}${m.difficulty} · ${m.minutes} min`,
    to: `/lessons/${m.id}`,
  }));
  const sources: Result[] = SOURCE_REGISTRY.map((s) => ({
    kind: 'source',
    id: s.id,
    title: s.title,
    detail: `${s.authorOrOrg}`,
    to: '/sources',
  }));
  const terms: Result[] = GLOSSARY.map((t) => ({
    kind: 'term',
    id: t.id,
    title: t.term,
    detail: `${t.category} · ${t.runtime}`,
    to: `/glossary?q=${encodeURIComponent(t.term)}`,
  }));
  const patterns: Result[] = TRIAGE.map((p) => ({
    kind: 'pattern',
    id: p.id,
    title: p.symptom,
    detail: `triage · ${p.layer}`,
    to: `/triage?s=${encodeURIComponent(p.id)}`,
  }));
  const all = [...lessons, ...terms, ...patterns, ...sources];
  if (q === '') return lessons.slice(0, 8);
  return all
    .filter((r) => r.title.toLowerCase().includes(q) || r.id.toLowerCase().includes(q) || r.detail.toLowerCase().includes(q))
    .slice(0, 12);
}

export function SearchPalette({ open, onClose }: SearchPaletteProps): React.JSX.Element | null {
  const [rawQuery, setRawQuery] = useState('');
  const [query, setQuery] = useState('');
  const [isPending, startTransition] = useTransition();
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const navigate = useNavigate();

  const results = useMemo(() => search(query), [query]);

  useEffect(() => {
    if (open) {
      setActiveIndex(0);
      const t = window.setTimeout(() => inputRef.current?.focus(), 10);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [open]);

  if (!open) return null;

  const commit = (result: Result): void => {
    onClose();
    navigate(result.to);
  };

  const onKeyDown = (ev: React.KeyboardEvent): void => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      onClose();
    } else if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      const r = results[activeIndex];
      if (r !== undefined) commit(r);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-[12vh]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search lessons, terms, patterns and sources"
        className="w-full max-w-xl overflow-hidden rounded-xl border border-line bg-surface shadow-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-line px-3.5 py-3">
          <Search className="h-4 w-4 text-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="search-palette-list"
            aria-label="Search lessons, terms, patterns and sources"
            value={rawQuery}
            onChange={(e) => {
              const v = e.target.value;
              setRawQuery(v);
              startTransition(() => {
                setQuery(v);
              });
            }}
            onKeyDown={onKeyDown}
            placeholder="Search lessons, glossary, triage, sources…"
            className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-muted"
          />
          {isPending && <span className="font-mono text-[10px] text-muted">…</span>}
          <kbd className="rounded border border-line px-1.5 py-0.5 font-mono text-[10px] text-muted">Esc</kbd>
        </div>
        <ul id="search-palette-list" role="listbox" aria-label="Results" className="max-h-80 overflow-auto p-1.5">
          {results.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">No matches.</li>}
          {results.map((r, i) => (
            <li key={`${r.kind}-${r.id}`} role="option" aria-selected={i === activeIndex}>
              <button
                type="button"
                onClick={() => commit(r)}
                onMouseEnter={() => setActiveIndex(i)}
                className={cn(
                  'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm',
                  i === activeIndex ? 'bg-active/10 text-ink' : 'text-ink',
                )}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{r.title}</span>
                  <span className="block truncate font-mono text-[10px] text-muted">{r.detail}</span>
                </span>
                <span className="shrink-0 rounded bg-canvas px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted">
                  {r.kind}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
