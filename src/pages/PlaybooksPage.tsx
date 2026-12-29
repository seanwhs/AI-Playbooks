import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { playbooks, type Playbook } from '../data/industries';
import { downloadPdf } from '../lib/pdf';

const btn = 'rounded border border-line px-3 py-1 text-left';

function Ask({ q, options, answer, why }: { q: string; options: string[]; answer: string; why: string }) {
  const [pick, setPick] = useState('');
  return (
    <div className="space-y-2">
      <p>{q}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o} type="button" className={btn} aria-pressed={pick === o} onClick={() => setPick(o)}>{o}</button>
        ))}
      </div>
      <p role="status">{pick && `${pick === answer ? 'Correct.' : `Not quite: ${answer}.`} ${why}`}</p>
    </div>
  );
}

function View({ p }: { p: Playbook }) {
  const sheet: [string, string][] = [['Quick win', p.quick], ['Strategic bet', p.bet], ['Guardrails', p.guard], ['Common pitfall', p.pitfall], ['Measure', p.metric]];
  const basics: [string, string][] = [['What', p.what], ['Why', p.why], ['How', p.how], ['When', p.when]];
  const roadmap = ['Data: list sources, owners and permissions; record a baseline.', `Pilot: ${p.quick}; track ${p.metric.toLowerCase()}.`, 'Integrate: add to existing tools, train staff, keep a fallback.'];
  return (
    <article className="space-y-8">
      <h1 className="text-2xl font-semibold">{p.name}</h1>
      <section><h2 className="text-lg font-semibold">Start here</h2>
        {basics.map(([k, v]) => <p key={k}><strong>{k}: </strong>{v}</p>)}</section>
      <section><h2 className="text-lg font-semibold">Roadmap</h2>
        <ol className="list-decimal pl-5">{roadmap.map((r) => <li key={r}>{r}</li>)}</ol></section>
      <section className="rounded border border-line bg-surface p-4"><h2 className="text-lg font-semibold">Cheatsheet</h2>
        {sheet.map(([k, v]) => <p key={k}><strong>{k}: </strong>{v}</p>)}
        <button type="button" className={`${btn} mt-3`} onClick={() => downloadPdf(`${p.id}-cheatsheet.pdf`, [`${p.name} cheatsheet`, '', ...[...basics, ...sheet].map(([k, v]) => `${k}: ${v}`)])}>Download PDF</button></section>
      <section><h2 className="text-lg font-semibold">Lab</h2><p>{p.lab}</p><p className="text-muted">Use invented or public data only.</p></section>
      <section className="space-y-4"><h2 className="text-lg font-semibold">Game: pick the right tool</h2>
        {p.game.map(([q, a]) => <Ask key={q} q={q} options={['Rules', 'ML', 'LLM']} answer={a} why={{ Rules: 'The logic is exact.', ML: 'It learns patterns from examples.', LLM: 'It involves open-ended language.' }[a]} />)}</section>
      <section className="space-y-4"><h2 className="text-lg font-semibold">Quiz</h2>
        {p.quiz.map(([q, right, wrong, why], i) => <Ask key={q} q={q} options={i % 2 ? [wrong, right] : [right, wrong]} answer={right} why={why} />)}</section>
      <details><summary className="text-lg font-semibold">Deep dive (advanced)</summary><p className="mt-2">{p.deep}</p></details>
    </article>
  );
}

export default function PlaybooksPage(): React.JSX.Element {
  const { id } = useParams<{ id: string }>();
  const p = playbooks.find((x) => x.id === id) ?? playbooks[0];
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4">
      <nav aria-label="Industry playbooks" className="flex flex-wrap gap-2">
        {playbooks.map((x) => <Link key={x.id} to={`/playbooks/${x.id}`} className={btn} aria-current={x === p ? 'page' : undefined}>{x.name}</Link>)}
      </nav>
      {p && <View key={p.id} p={p} />}
    </div>
  );
}
