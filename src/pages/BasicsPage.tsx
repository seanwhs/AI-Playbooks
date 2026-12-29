import { useState } from 'react';
import { Link } from 'react-router-dom';

const terms: [string, string, string][] = [
  ['Model', 'Software that learned patterns from examples.', 'Behavior is statistical, so test it on your own cases.'],
  ['LLM', 'A model that predicts and generates text.', 'Fluency is not evidence of accuracy.'],
  ['Prompt', 'The instructions and material you give a model.', 'Version prompts and test changes.'],
  ['Token', 'A small piece of text a model reads or writes.', 'Cost, speed and context limits are counted in tokens.'],
  ['Context window', 'How much a model can consider at once.', 'More context can add distraction and cost.'],
  ['RAG', 'Fetching relevant documents before answering.', 'Measure retrieval separately from the answer.'],
  ['Embedding', 'Numbers that represent meaning for similarity search.', 'Exact codes and names may still need keyword search.'],
  ['Agent', 'A model that chooses tools and takes steps.', 'Set budgets, permissions and stop conditions.'],
  ['Hallucination', 'Confident output that is unsupported or false.', 'Require sources and check them.'],
  ['Evaluation', 'A repeatable test of output quality.', 'Keep a fixed set and add every real failure.'],
  ['Fine-tuning', 'Further training on your examples.', 'Try better prompts and retrieval first.'],
  ['Human in the loop', 'A person checks before action.', 'Review needs time and authority to say no.'],
];
const checks = ['A named owner for the workflow', 'A task that repeats often', 'Permission to use the data', 'A measured baseline', 'Examples of good and bad output', 'A person who reviews results', 'A fallback if the AI fails'];
const card = 'rounded-2xl border border-line bg-surface p-4';

export default function BasicsPage(): React.JSX.Element {
  const [done, setDone] = useState<string[]>([]);
  const next = checks.find((c) => !done.includes(c));
  return (
    <div className="mx-auto max-w-4xl space-y-8 p-4">
      <header>
        <h1 className="text-3xl font-bold">AI basics</h1>
        <p className="text-muted">Plain meanings first, with a practitioner note under each.</p>
      </header>
      <dl className="grid gap-3 sm:grid-cols-2">
        {terms.map(([t, plain, expert]) => (
          <div key={t} className={card}>
            <dt className="font-semibold">{t}</dt>
            <dd>{plain}</dd>
            <dd className="mt-2 text-sm text-muted">In practice: {expert}</dd>
          </div>
        ))}
      </dl>
      <section className={`${card} space-y-2`}>
        <h2 className="text-xl font-semibold">Are you ready to pilot?</h2>
        {checks.map((c) => (
          <label key={c} className="flex gap-2">
            <input type="checkbox" checked={done.includes(c)} onChange={() => setDone(done.includes(c) ? done.filter((x) => x !== c) : [...done, c])} />
            {c}
          </label>
        ))}
        <progress className="w-full" aria-label="Readiness" max={checks.length} value={done.length} />
        <p role="status">{next ? `${done.length} of ${checks.length}. Next: ${next.toLowerCase()}.` : 'Ready for a small pilot.'}</p>
        <Link to="/playbooks" className="underline">Choose a playbook</Link>
      </section>
    </div>
  );
}
