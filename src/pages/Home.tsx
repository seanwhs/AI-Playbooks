// Home: interactive hero, learning paths, playbook gallery, lesson catalog.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CourseCatalog } from '../components/features/CourseCatalog';
import { playbooks } from '../data/industries';
import { useCases } from '../data/usecases';
import { allLessonMetas, tracks } from '../data/tracks';

const card = 'rounded-2xl border border-line bg-surface p-5';
const primary = 'rounded-lg bg-active px-5 py-3 font-semibold text-white hover:opacity-90';
const secondary = 'rounded-lg border border-line bg-surface px-5 py-3 font-semibold text-ink hover:border-active';

// One worked request, so the hero shows what a safe AI workflow looks like.
const flow: [string, string][] = [
  ['Ask', '"Can I return opened headphones after 10 days?"'],
  ['Retrieve', 'Policy 4.2: unopened items can be returned within 14 days.'],
  ['Draft', '"The policy covers unopened items only, so I cannot confirm this."'],
  ['Check', 'No rule for opened items. The answer must not invent one.'],
  ['Hand off', 'A support agent decides, with the question and policy attached.'],
];

const paths: [string, string, [string, string][]][] = [
  ['New to AI', 'Learn the words, then try one safe exercise.', [['Read the basics', '/basics'], ['Learn the terms', '/glossary'], ['Try a support playbook', '/playbooks/support'], ['Browse quick wins', '/use-cases']]],
  ['Leading a team', 'Pick a use case, size the value and plan a pilot.', [['Compare use cases', '/use-cases'], ['Compare runtime modes', '/modes'], ['Check readiness', '/basics'], ['Open an industry playbook', '/playbooks/healthcare']]],
  ['Building systems', 'Watch how agents and retrieval behave, step by step.', [['Context compaction', '/lessons/context-compaction'], ['Failure triage runbook', '/triage'], ['Tool loop deadlocks', '/lessons/tool-loop-deadlock'], ['Hybrid RAG drift', '/lessons/rag-hybrid-drift']]],
];

function Demo() {
  const [step, setStep] = useState(0);
  return (
    <div className={`${card} shadow-lg`}>
      <h2 className="font-semibold text-ink">Follow one request</h2>
      <ol className="mt-3 space-y-2">
        {flow.map(([name, text], i) => (
          <li key={name}>
            <button type="button" aria-current={i === step ? 'step' : undefined} onClick={() => setStep(i)} className="w-full rounded-lg border border-line px-3 py-2 text-left font-semibold text-ink aria-[current=step]:border-active">
              {i + 1}. {name}
              {i <= step && <span className="mt-1 block font-normal text-muted">{text}</span>}
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className={`${secondary} mt-3 w-full`} onClick={() => setStep((step + 1) % flow.length)}>{step === flow.length - 1 ? 'Start again' : 'Next step'}</button>
    </div>
  );
}

export default function Home(): React.JSX.Element {
  const stats: [number, string][] = [[playbooks.length, 'playbooks'], [useCases.length, 'use cases'], [allLessonMetas().length, 'lessons'], [tracks.length, 'tracks']];
  return (
    <div className="mx-auto w-full max-w-6xl space-y-16 px-4 py-10">
      <section className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <h1 className="text-4xl font-extrabold leading-tight text-ink sm:text-6xl">See how AI works, then put it to work.</h1>
          <p className="mt-5 max-w-xl text-lg text-muted">Animated lessons and practical playbooks for beginners through experts. Free, with no login.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/basics" className={primary}>Start with the basics</Link>
            <Link to="/playbooks" className={secondary}>Explore playbooks</Link>
          </div>
          <dl className="mt-8 flex flex-wrap gap-x-8 gap-y-3">
            {stats.map(([n, label]) => (
              <div key={label} className="flex items-baseline gap-2"><dt className="order-2 text-muted">{label}</dt><dd className="text-2xl font-bold text-ink">{n}</dd></div>
            ))}
          </dl>
        </div>
        <Demo />
      </section>

      <section>
        <h2 className="text-2xl font-bold text-ink">Choose your path</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {paths.map(([title, blurb, links]) => (
            <div key={title} className={card}>
              <h3 className="text-lg font-semibold text-ink">{title}</h3>
              <p className="mt-1 text-muted">{blurb}</p>
              <ol className="mt-3 list-decimal space-y-1 pl-5">
                {links.map(([label, to]) => <li key={label}><Link to={to} className="underline">{label}</Link></li>)}
              </ol>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-2xl font-bold text-ink">Playbooks by industry and team</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {playbooks.map((p) => (
            <Link key={p.id} to={`/playbooks/${p.id}`} className={`${card} hover:border-active`}>
              <h3 className="font-semibold text-ink">{p.name}</h3>
              <p className="mt-2 text-sm text-muted">Quick win: {p.quick}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className={card}>
        <h2 className="text-2xl font-bold text-ink">How a lesson works</h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-5">
          {['Problem', 'Technique', 'Insight', 'Case', 'Recap'].map((b, i) => <li key={b} className="border-t-2 border-active pt-2 font-semibold text-ink">{i + 1}. {b}</li>)}
        </ol>
        <p className="mt-4 text-muted">Step through each diagram at your own pace and compare runtimes. Runtime claims cite their sources.</p>
      </section>

      <CourseCatalog tracks={tracks} />
    </div>
  );
}
