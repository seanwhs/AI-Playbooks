import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { playbooks, type Playbook } from '../data/industries';
import { UseCaseCards } from '../components/features/UseCaseCards';
import { useCases } from '../data/usecases';
import { cheatKeys, deepKeys, depth } from '../data/depth';
import { practice } from '../data/practice';
import { downloadPdf } from '../lib/pdf';

const btn = 'rounded-lg border border-line bg-surface px-3 py-1.5 text-left hover:border-[var(--c-active)] aria-pressed:border-[var(--c-active)] aria-pressed:font-semibold';
const card = 'rounded-2xl border border-line bg-surface p-5 shadow-sm';

function Ask({ q, options, answer, why, onPick }: { q: string; options: string[]; answer: string; why: string; onPick: (correct: boolean) => void }) {
  const [pick, setPick] = useState('');
  return (
    <div className="space-y-2">
      <p>{q}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o} type="button" className={btn} aria-pressed={pick === o} onClick={() => { setPick(o); onPick(o === answer); }}>{o}</button>
        ))}
      </div>
      <p role="status">{pick && `${pick === answer ? 'Correct.' : `Not quite: ${answer}.`} ${why}`}</p>
    </div>
  );
}

const tabs = ['Learn', 'Use cases', 'Cheatsheet', 'Practice', 'Deep dive'];
const hues = [170, 140, 260, 25, 210, 40, 230, 320, 190, 290, 10, 95];

function Cards({ items }: { items: [string, string][] }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k} className={card}><dt className="mb-1 font-semibold">{k}</dt><dd className="leading-relaxed text-muted">{v}</dd></div>
      ))}
    </dl>
  );
}

function View({ p, hue }: { p: Playbook; hue: number }) {
  const [tab, setTab] = useState('Learn');
  const [copied, setCopied] = useState(false);
  const extra = depth[p.id] ?? [];
  const more = practice[p.id];
  const quiz = [...p.quiz, ...(more?.quiz ?? [])];
  const [marks, setMarks] = useState<Record<string, boolean>>({});
  const mark = (q: string) => (ok: boolean) => setMarks((m) => (q in m ? m : { ...m, [q]: ok }));
  const total = p.game.length + quiz.length;
  const basics: [string, string][] = [['What', p.what], ['Why', p.why], ['How', p.how], ['When', p.when]];
  const prompt = extra[0] ?? '';
  const sheet: [string, string][] = [['Quick win', p.quick], ['Strategic bet', p.bet], ['Guardrails', p.guard], ['Common pitfall', p.pitfall], ['Measure', p.metric], ...cheatKeys.slice(1).map((k, i): [string, string] => [k, extra[i + 1] ?? ''])];
  const deep: [string, string][] = [['Expert insight', p.deep], ...deepKeys.map((k, i): [string, string] => [k, extra[i + 4] ?? ''])];
  const roadmap = [['Prepare data', 'List sources, owners and permissions. Record a baseline.'], ['Pilot', `${p.quick}. Track ${p.metric.toLowerCase()}.`], ['Integrate', 'Fit existing tools, train staff and keep a manual fallback.']];
  const pdf = () => downloadPdf(`${p.id}-cheatsheet.pdf`, [`${p.name} cheatsheet`, '', ...[...basics, [cheatKeys[0] ?? '', prompt], ...sheet].flatMap(([k, v]) => [`${k}: ${v}`, ''])]);
  return (
    <article className="min-w-0 space-y-6">
      <header className="rounded-3xl border border-line p-6 sm:p-8" style={{ background: `linear-gradient(135deg, hsl(${hue} 75% 50% / .18), transparent 70%)` }}>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{p.name}</h1>
        <p className="mt-3 max-w-prose text-lg text-muted">{p.what}</p>
      </header>
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => <button key={t} type="button" className={btn} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      <div hidden={tab !== 'Learn'} className="space-y-6">
        <Cards items={basics} />
        <h2 className="text-xl font-semibold">Roadmap</h2>
        <ol className="space-y-3 border-l-2 border-line pl-5">
          {roadmap.map(([k, v], i) => <li key={k}><strong>{i + 1}. {k}</strong><p className="text-muted">{v}</p></li>)}
        </ol>
      </div>
      <div hidden={tab !== 'Use cases'} className="space-y-4">
        <UseCaseCards items={useCases.filter((u) => u.area === p.id)} />
        <Link to="/use-cases" className={`${btn} inline-block`}>Browse all use cases</Link>
      </div>
      <div hidden={tab !== 'Cheatsheet'} className="space-y-4">
        <div className={card}>
          <h2 className="font-semibold">{cheatKeys[0]}</h2>
          <p className="my-3 rounded-lg border border-line p-3 font-mono text-sm">{prompt}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={() => void navigator.clipboard.writeText(prompt).then(() => setCopied(true), () => setCopied(false))}>{copied ? 'Copied' : 'Copy prompt'}</button>
            <button type="button" className={btn} onClick={pdf}>Download PDF</button>
          </div>
        </div>
        <Cards items={sheet} />
      </div>
      <div hidden={tab !== 'Practice'} className="space-y-4">
        <p role="status" className="font-semibold">First-try score: {Object.values(marks).filter(Boolean).length} of {total} ({Object.keys(marks).length} answered)</p>
        <section className={card}><h2 className="text-xl font-semibold">Lab</h2><p className="mt-2">{p.lab}</p><p className="text-muted">Use invented or public data only.</p>
          {more && <><h3 className="mt-3 font-semibold">Sample input</h3><p className="rounded-lg border border-line p-3 font-mono text-sm">{more.sample}</p>
            <details className="mt-3"><summary className="cursor-pointer">Check your result</summary><p className="mt-2">{more.good}</p></details></>}</section>
        <section className={`${card} space-y-4`}><h2 className="text-xl font-semibold">Game: pick the right tool</h2>
          {p.game.map(([q, a]) => <Ask key={q} q={q} options={['Rules', 'ML', 'LLM']} answer={a} onPick={mark(q)} why={{ Rules: 'The logic is exact.', ML: 'It learns patterns from examples.', LLM: 'It involves open-ended language.' }[a]} />)}</section>
        <section className={`${card} space-y-4`}><h2 className="text-xl font-semibold">Quiz</h2>
          {quiz.map(([q, right, wrong, why], i) => <Ask key={q} q={q} options={i % 2 ? [wrong, right] : [right, wrong]} answer={right} why={why} onPick={mark(q)} />)}</section>
      </div>
      <div hidden={tab !== 'Deep dive'} className="space-y-3">
        {deep.map(([k, v], i) => <details key={k} open={i === 0} className={card}><summary className="cursor-pointer text-lg font-semibold">{k}</summary><p className="mt-3 max-w-prose leading-relaxed">{v}</p></details>)}
      </div>
    </article>
  );
}

export default function PlaybooksPage(): React.JSX.Element {
  const { id } = useParams<{ id: string }>();
  const [query, setQuery] = useState('');
  const index = Math.max(0, playbooks.findIndex((x) => x.id === id));
  const p = playbooks[index];
  const shown = playbooks.filter((x) => `${x.name} ${x.what} ${x.quick} ${x.bet}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <div className="mx-auto grid max-w-6xl gap-8 p-4 md:grid-cols-[15rem_1fr]">
      <aside className="space-y-3 self-start md:sticky md:top-20">
        <input type="search" aria-label="Filter playbooks" placeholder="Filter playbooks" value={query} onChange={(e) => setQuery(e.target.value)} className="w-full rounded-lg border border-line bg-surface px-3 py-2" />
        <nav aria-label="Playbooks" className="flex flex-wrap gap-1 md:flex-col">
          {shown.map((x) => <Link key={x.id} to={`/playbooks/${x.id}`} aria-current={x === p ? 'page' : undefined} className="rounded-lg px-3 py-2 text-muted hover:text-ink aria-[current=page]:bg-surface aria-[current=page]:font-semibold aria-[current=page]:text-ink">{x.name}</Link>)}
          {shown.length === 0 && <p className="text-muted">No match. Try a shorter word.</p>}
        </nav>
      </aside>
      {p && <View key={p.id} p={p} hue={hues[index] ?? 210} />}
    </div>
  );
}
