import { Link } from 'react-router-dom';
import { CHOICE_RULES, MODE_MATRIX, WORKFLOW_PATTERNS } from '../data/modes';
import { SOURCE_REGISTRY } from '../data/sources';
import { findLessonMeta } from '../data/tracks';

const card = 'rounded-2xl border border-line bg-surface p-4';
const COLS = ['Hosted API', 'Open weights', 'Agent runtime'] as const;

const SRC = new Map(SOURCE_REGISTRY.map((s) => [s.id, s]));

function lessonTitle(id: string): string {
  return findLessonMeta(id)?.meta.title ?? id;
}

export default function ModesPage(): React.JSX.Element {
  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4">
      <header>
        <h1 className="text-3xl font-bold">Pick your runtime mode</h1>
        <p className="text-muted">
          Hosted API, open weights, or an agent runtime — what each costs you to own, run and defend.{' '}
          <Link to="/sources" className="underline">
            Source registry
          </Link>
        </p>
      </header>

      <div className={card}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[64rem] border-collapse text-left align-top text-sm">
            <caption className="mb-3 text-left text-muted">
              Side-by-side comparison. Columns are runtimes; rows are the trade-offs that decide the pick.
            </caption>
            <thead>
              <tr>
                <th scope="col" className="border-b border-line p-2 font-semibold">
                  Aspect
                </th>
                {COLS.map((c) => (
                  <th key={c} scope="col" className="border-b border-line p-2 font-semibold">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MODE_MATRIX.map((row) => (
                <tr key={row.label}>
                  <th scope="row" className="border-b border-line p-2 align-top font-semibold">
                    {row.label}
                  </th>
                  {row.values.map((v, i) => (
                    <td key={i} className="border-b border-line p-2 align-top leading-relaxed text-muted">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <section aria-label="Rules of thumb">
        <h2 className="mb-3 text-xl font-semibold">If your concern is…</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {CHOICE_RULES.map((r) => (
            <div key={r.concern} className={card}>
              <h3 className="font-semibold">
                {r.concern} <span className="text-muted">→</span> <span className="text-active">{r.pick}</span>
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-muted">{r.why}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Workflow patterns">
        <h2 className="mb-3 text-xl font-semibold">Workflow patterns, by shape</h2>
        <div className={card}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] border-collapse text-left align-top text-sm">
              <caption className="mb-3 text-left text-muted">
                Compositions that work across runtimes — each links to the lesson that walks it through.
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="border-b border-line p-2 font-semibold">
                    Technique
                  </th>
                  <th scope="col" className="border-b border-line p-2 font-semibold">
                    Shape
                  </th>
                  <th scope="col" className="border-b border-line p-2 font-semibold">
                    When to use
                  </th>
                  <th scope="col" className="border-b border-line p-2 font-semibold">
                    Lesson · Sources
                  </th>
                </tr>
              </thead>
              <tbody>
                {WORKFLOW_PATTERNS.map((w) => (
                  <tr key={w.name}>
                    <th scope="row" className="border-b border-line p-2 align-top font-semibold">
                      {w.name}
                    </th>
                    <td className="border-b border-line p-2 align-top leading-relaxed">{w.pattern}</td>
                    <td className="border-b border-line p-2 align-top leading-relaxed text-muted">{w.when}</td>
                    <td className="border-b border-line p-2 align-top">
                      <Link to={`/lessons/${w.lessonId}`} className="underline">
                        {lessonTitle(w.lessonId)}
                      </Link>
                      <span className="mt-1 flex flex-wrap gap-x-2 text-xs text-muted">
                        {w.sourceIds.map((id) => {
                          const s = SRC.get(id);
                          return s === undefined ? null : (
                            <a key={id} href={s.url} target="_blank" rel="noreferrer" className="underline">
                              {s.authorOrOrg}
                            </a>
                          );
                        })}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <p className="text-sm text-muted">
        Something already broken? <Link to="/triage" className="underline">Triage runbook</Link> ·{' '}
        <Link to="/glossary" className="underline">Term definitions</Link> ·{' '}
        <Link to="/playbooks" className="underline">Industry playbooks</Link>
      </p>
    </div>
  );
}
