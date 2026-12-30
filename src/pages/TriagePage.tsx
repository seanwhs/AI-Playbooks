import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FIRST_MINUTES, TRIAGE, triageLayers } from '../data/triage';
import type { TriageLayer } from '../data/triage';
import { SOURCE_REGISTRY } from '../data/sources';
import { findLessonMeta } from '../data/tracks';

const card = 'rounded-2xl border border-line bg-surface p-4';
const chip =
  'rounded-lg border border-line bg-surface px-3 py-1.5 text-left text-sm hover:border-[var(--c-active)] aria-pressed:border-[var(--c-active)] aria-pressed:font-semibold';

const SRC = new Map(SOURCE_REGISTRY.map((s) => [s.id, s]));
const LAYERS = triageLayers();

function lessonTitle(id: string): string {
  return findLessonMeta(id)?.meta.title ?? id;
}

function RowList({ label, items }: { label: string; items: string[] }): React.JSX.Element {
  return (
    <div>
      <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">{label}</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-relaxed">
        {items.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    </div>
  );
}

export default function TriagePage(): React.JSX.Element {
  const [params] = useSearchParams();
  const sParam = params.get('s');
  const initial = sParam === null ? '' : (TRIAGE.find((p) => p.id === sParam)?.symptom ?? sParam);
  const [query, setQuery] = useState(initial);
  const [layer, setLayer] = useState<'all' | TriageLayer>('all');

  useEffect(() => {
    if (sParam === null) return;
    setQuery(TRIAGE.find((p) => p.id === sParam)?.symptom ?? sParam);
  }, [sParam]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TRIAGE.filter(
      (p) =>
        (layer === 'all' || p.layer === layer) &&
        (q === '' || `${p.symptom} ${p.suspects.join(' ')} ${p.mitigations.join(' ')}`.toLowerCase().includes(q)),
    );
  }, [query, layer]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4">
      <header>
        <h1 className="text-3xl font-bold">Failure triage</h1>
        <p className="text-muted">Symptom-first runbook: what breaks, which layer caused it, and what to do first.</p>
      </header>

      <section className={`${card} border-l-4 border-l-[var(--c-active)]`} aria-label="First five minutes">
        <h2 className="font-semibold">The first five minutes</h2>
        <ol className="mt-2 space-y-1.5 text-sm leading-relaxed">
          {FIRST_MINUTES.map((step, i) => (
            <li key={step}>
              <strong className="mr-1 font-mono">{i + 1}.</strong>
              {step}
            </li>
          ))}
        </ol>
      </section>

      <div className={`${card} space-y-3`}>
        <input
          type="search"
          aria-label="Search triage symptoms"
          placeholder="Search a symptom (try “cost” or “injection”)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-lg border border-line bg-canvas px-3 py-2"
        />
        <div role="group" aria-label="Filter by layer" className="flex flex-wrap gap-2">
          <button type="button" className={chip} aria-pressed={layer === 'all'} onClick={() => setLayer('all')}>
            All layers
          </button>
          {LAYERS.map((l) => (
            <button key={l} type="button" className={chip} aria-pressed={layer === l} onClick={() => setLayer(l)}>
              {l}
            </button>
          ))}
        </div>
        <p role="status" className="text-sm text-muted">
          {shown.length} of {TRIAGE.length} patterns shown.
        </p>
      </div>

      {shown.length === 0 && (
        <p className="text-muted">
          No pattern matches. Try one word, or <Link to="/glossary" className="underline">look up the term in the glossary</Link>.
        </p>
      )}

      <section aria-label="Triage patterns" className="space-y-3">
        {shown.map((p) => (
          <article key={p.id} id={p.id} className={`${card} space-y-3`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">{p.symptom}</h2>
              <span className="font-mono text-[10px] uppercase text-muted">{p.layer}</span>
            </div>
            <RowList label="Usual suspects" items={p.suspects} />
            <RowList label="Check these first" items={p.checks} />
            <div className="rounded-lg border border-line bg-canvas p-3 text-sm">
              <strong>First action:</strong> {p.firstAction}
            </div>
            <RowList label="Mitigations" items={p.mitigations} />
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
              {p.lessonIds.map((id) => (
                <Link key={id} to={`/lessons/${id}`} className="underline">
                  {lessonTitle(id)}
                </Link>
              ))}
              {p.sourceIds.map((id) => {
                const s = SRC.get(id);
                return s === undefined ? null : (
                  <a key={id} href={s.url} target="_blank" rel="noreferrer" className="text-xs text-muted underline">
                    {s.authorOrOrg}
                  </a>
                );
              })}
            </div>
          </article>
        ))}
      </section>

      <p className="text-sm text-muted">
        How the signals are collected: <Link to="/lessons/failure-triage-observability" className="underline">Failure Triage &amp; Open Telemetry</Link> ·
        Know the words: <Link to="/glossary" className="underline">glossary</Link> ·
        Picking a runtime: <Link to="/modes" className="underline">mode comparison</Link>
      </p>
    </div>
  );
}
