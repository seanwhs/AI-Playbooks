// Home — hero, deterministic-simulation pitch, full catalog, beat arc explainer.

import { Link } from 'react-router-dom';
import { ArrowRight, Gauge, Layers, Move3d, ShieldCheck } from 'lucide-react';
import { CourseCatalog } from '../components/features/CourseCatalog';
import { allLessonMetas, tracks } from '../data/tracks';

export default function Home(): React.JSX.Element {
  const metas = allLessonMetas();
  const full = metas.filter((m) => m.stub === false).length;
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10">
      <section className="mb-12">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-active">Free · no login · zero backend</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-extrabold leading-tight text-ink sm:text-5xl">
          See the tokens &amp; agents move.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">
          AI engineering taught by watching prompts, context windows, retrievers, routers, and evaluators execute —
          step by step, deterministically, reproducibly.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/lessons/context-compaction"
            className="flex items-center gap-2 rounded-lg bg-active px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
          >
            Start with context compaction <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            to="/tracks/agents-routing"
            className="rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink hover:border-active"
          >
            Browse agent playbooks
          </Link>
        </div>
        <p className="mt-3 font-mono text-xs text-muted">
          {metas.length} lessons · {full} full simulations · {metas.length - full} stubs · {tracks.length} tracks
        </p>
      </section>

      <section className="mb-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Why deterministic simulations">
        <Feature icon={<Move3d className="h-5 w-5" aria-hidden="true" />} title="Deterministic scenes">
          Every frame is a pure function of (lesson, step). Snapshot-tested in CI — byte-identical across machines.
        </Feature>
        <Feature icon={<Layers className="h-5 w-5" aria-hidden="true" />} title="Five-beat arc">
          Problem → Technique → Insight → Case → Recap. One pedagogical shape for every lesson.
        </Feature>
        <Feature icon={<Gauge className="h-5 w-5" aria-hidden="true" />} title="Live telemetry">
          Monospace metrics with per-step deltas: tokens, tool calls, cache hits, retries, cost, latency.
        </Feature>
        <Feature icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />} title="Source-grounded">
          Runtime claims cite primary docs — Anthropic, OpenAI, vLLM, LangGraph, Temporal, MCP, OWASP, HELM.
        </Feature>
      </section>

      <section className="mb-12 rounded-xl border border-line bg-surface p-5" aria-label="How lessons work">
        <h2 className="text-lg font-bold text-ink">How a lesson works</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-5">
          {['Problem', 'Technique', 'Insight', 'Case', 'Recap'].map((b, i) => (
            <div key={b} className="rounded-lg border border-line bg-canvas p-3 text-center">
              <p className="font-mono text-[10px] uppercase text-muted">Beat {i + 1}</p>
              <p className="mt-1 text-sm font-semibold text-ink">{b}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted">
          Scrub the timeline, step with the keyboard (Space · ←/→ · R), switch the Runtime Lens to compare hosted APIs,
          open-weights serving, and agent runtimes at every step.
        </p>
      </section>

      <CourseCatalog tracks={tracks} />
    </div>
  );
}

function Feature({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <p className="flex items-center gap-2 text-sm font-bold text-ink">
        <span className="text-active">{icon}</span>
        {title}
      </p>
      <p className="mt-1.5 text-xs leading-relaxed text-muted">{children}</p>
    </div>
  );
}
