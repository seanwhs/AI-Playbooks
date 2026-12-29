// Sources page — the canonical primary-source registry (§0.6).

import { SOURCE_REGISTRY } from '../data/sources';
import type { SourceCategory } from '../data/sources';

const CATEGORY_LABELS: Record<SourceCategory, string> = {
  'provider-docs': 'Official LLM & tool-use documentation',
  'serving-docs': 'Open-weights serving documentation',
  'agent-runtime-docs': 'Agent / workflow runtime documentation',
  security: 'Security guidance',
  papers: 'Papers & engineering playbooks',
  evals: 'Evaluation & reliability playbooks',
};

export default function SourcesPage(): React.JSX.Element {
  const grouped = new Map<SourceCategory, typeof SOURCE_REGISTRY>();
  for (const s of SOURCE_REGISTRY) {
    const list = grouped.get(s.category) ?? [];
    list.push(s);
    grouped.set(s.category, list);
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-extrabold text-ink">Source registry</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Every runtime claim in AI Playbooks maps to a primary source here (Gate V7 verifies the wiring). Access dates
        reflect link verification for this build.
      </p>
      <div className="mt-8 flex flex-col gap-8">
        {[...grouped.entries()].map(([cat, entries]) => (
          <section key={cat} aria-labelledby={`cat-${cat}`}>
            <h2 id={`cat-${cat}`} className="font-mono text-xs uppercase tracking-wide text-muted">
              {CATEGORY_LABELS[cat]}
            </h2>
            <ul className="mt-3 flex flex-col gap-3">
              {entries.map((s) => (
                <li key={s.id} className="rounded-lg border border-line bg-surface p-4">
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-active hover:underline">
                    {s.title}
                  </a>
                  <p className="mt-0.5 text-xs text-muted">
                    {s.authorOrOrg} · {s.sectionOrDoc ?? 'docs'} · accessed {s.accessedAt}
                  </p>
                  <p className="mt-1.5 flex flex-wrap gap-1.5">
                    {s.scope.map((r) => (
                      <span key={r} className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-muted">
                        {r}
                      </span>
                    ))}
                    <span className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-muted">
                      id: {s.id}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
