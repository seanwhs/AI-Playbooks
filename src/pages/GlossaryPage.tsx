import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { GLOSSARY, glossaryCategories } from '../data/glossary';
import type { GlossaryCategory, GlossaryRuntime } from '../data/glossary';
import { SOURCE_REGISTRY } from '../data/sources';
import { findLessonMeta } from '../data/tracks';

const card = 'rounded-2xl border border-line bg-surface p-4';
const chip =
  'rounded-lg border border-line bg-surface px-3 py-1.5 text-left text-sm hover:border-[var(--c-active)] aria-pressed:border-[var(--c-active)] aria-pressed:font-semibold';

const SRC = new Map(SOURCE_REGISTRY.map((s) => [s.id, s]));
const RUNTIMES: GlossaryRuntime[] = ['hosted-api', 'open-weights', 'agent-runtime'];
const CATEGORIES = glossaryCategories();

function lessonTitle(id: string): string {
  return findLessonMeta(id)?.meta.title ?? id;
}

export default function GlossaryPage(): React.JSX.Element {
  const [params] = useSearchParams();
  const qParam = params.get('q') ?? '';
  const [query, setQuery] = useState(qParam);
  const [category, setCategory] = useState<'all' | GlossaryCategory>('all');
  const [runtime, setRuntime] = useState<'any' | GlossaryRuntime>('any');

  useEffect(() => {
    setQuery(qParam);
  }, [qParam]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOSSARY.filter(
      (t) =>
        (category === 'all' || t.category === category) &&
        (runtime === 'any' || t.runtime === runtime || t.runtime === 'all') &&
        (q === '' || `${t.term} ${t.aka ?? ''} ${t.plain}`.toLowerCase().includes(q)),
    );
  }, [query, category, runtime]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4">
      <header>
        <h1 className="text-3xl font-bold">AI glossary</h1>
        <p className="text-muted">The site&apos;s working vocabulary — a plain sentence, a precise one, and the lesson that teaches it.</p>
      </header>

      <div className={`${card} space-y-3`}>
        <input
          type="search"
          aria-label="Search glossary terms"
          placeholder="Search terms (try “cache”)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-lg border border-line bg-canvas px-3 py-2"
        />
        <div className="flex flex-wrap items-center gap-2">
          <span className="sr-only" id="cat-label">Category</span>
          <div role="group" aria-labelledby="cat-label" className="flex flex-wrap gap-2">
            <button type="button" className={chip} aria-pressed={category === 'all'} onClick={() => setCategory('all')}>
              All categories
            </button>
            {CATEGORIES.map((c) => (
              <button key={c} type="button" className={chip} aria-pressed={category === c} onClick={() => setCategory(c)}>
                {c}
              </button>
            ))}
          </div>
          <label className="ml-auto flex items-center gap-2 text-sm">
            Runtime
            <select
              value={runtime}
              onChange={(e) => setRuntime(e.target.value as 'any' | GlossaryRuntime)}
              className="rounded-lg border border-line bg-canvas px-2 py-1.5"
            >
              <option value="any">Any runtime</option>
              {RUNTIMES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p role="status" className="text-sm text-muted">
          {shown.length} of {GLOSSARY.length} terms shown.
        </p>
      </div>

      {shown.length === 0 && (
        <p className="text-muted">
          No match. Clear the search or <Link to="/triage" className="underline">browse the triage runbook</Link> instead.
        </p>
      )}

      <section aria-label="Glossary terms" className="grid gap-3 sm:grid-cols-2">
        {shown.map((t) => (
          <article key={t.id} className={card}>
            <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold">{t.term}</h2>
              <span className="font-mono text-[10px] uppercase text-muted">
                {t.category} · {t.runtime}
              </span>
            </div>
            {t.aka !== undefined && <p className="text-sm text-muted">aka {t.aka}</p>}
            <p className="leading-relaxed">{t.plain}</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t.technical}</p>
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-sm">
              {t.lessonIds.map((id) => (
                <Link key={id} to={`/lessons/${id}`} className="underline">
                  {lessonTitle(id)}
                </Link>
              ))}
            </div>
            <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
              {t.sourceIds.map((id) => {
                const s = SRC.get(id);
                return s === undefined ? null : (
                  <a key={id} href={s.url} target="_blank" rel="noreferrer" className="underline">
                    {s.authorOrOrg}
                  </a>
                );
              })}
            </p>
          </article>
        ))}
      </section>

      <p className="text-sm text-muted">
        Seeing one break in production? <Link to="/triage" className="underline">Failure triage</Link> · Not sure which runtime to pick?{' '}
        <Link to="/modes" className="underline">Compare modes</Link> · New here? <Link to="/basics" className="underline">AI basics</Link>
      </p>
    </div>
  );
}
