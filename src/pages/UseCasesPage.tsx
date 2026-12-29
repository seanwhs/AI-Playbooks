import { useState } from 'react';
import { UseCaseCards } from '../components/features/UseCaseCards';
import { areas, useCases } from '../data/usecases';

const field = 'w-full rounded-lg border border-line bg-surface px-3 py-2';
const fields = ['Tasks per month', 'Minutes per task', 'Hourly cost', 'Percent time saved', 'Monthly running cost'];

function Calculator() {
  const [v, setV] = useState([1000, 15, 40, 30, 500]);
  const [tasks = 0, mins = 0, rate = 0, saved = 0, run = 0] = v;
  const net = ((tasks * mins) / 60 * rate * (saved / 100) - run) * 12;
  return (
    <section className="space-y-3 rounded-2xl border border-line p-5">
      <h2 className="text-xl font-semibold">Savings calculator</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {fields.map((f, i) => <label key={f} className="text-sm">{f}<input type="number" min="0" className={field} value={v[i]} onChange={(e) => setV(v.map((x, j) => (j === i ? Number(e.target.value) : x)))} /></label>)}
      </div>
      <p role="status" className="text-2xl font-bold">Net per year: {Math.round(net).toLocaleString()}</p>
      <p className="text-sm text-muted">In your currency. Excludes build cost. Time saved is your assumption until a pilot measures it.</p>
    </section>
  );
}

export default function UseCasesPage(): React.JSX.Element {
  const [pick, setPick] = useState<Record<string, string>>({});
  const [query, setQuery] = useState('');
  const filters = (['area', 'type', 'effort', 'sens'] as const).map((key) => ({ key, values: [...new Set(useCases.map((u) => u[key]))] }));
  const names = { area: 'All areas', type: 'All data types', effort: 'Any effort', sens: 'Any sensitivity' };
  const shown = useCases.filter((u) => filters.every(({ key }) => !pick[key] || u[key] === pick[key]) && `${u.name} ${u.how}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4">
      <h1 className="text-3xl font-bold">Use-case library</h1>
      <p className="max-w-prose text-muted">Start with a quick win on lower-sensitivity data. Move to strategic bets once you can measure quality.</p>
      <div className="grid gap-2 sm:grid-cols-5">
        <input type="search" aria-label="Search use cases" placeholder="Search" className={field} value={query} onChange={(e) => setQuery(e.target.value)} />
        {filters.map(({ key, values }) => (
          <select key={key} aria-label={names[key]} className={field} value={pick[key] ?? ''} onChange={(e) => setPick({ ...pick, [key]: e.target.value })}>
            <option value="">{names[key]}</option>
            {values.map((x) => <option key={x} value={x}>{key === 'area' ? areas[x] : x}</option>)}
          </select>
        ))}
      </div>
      <p role="status">{shown.length} of {useCases.length} use cases</p>
      {shown.length ? <UseCaseCards items={shown} /> : <p>No match. Clear a filter or shorten your search.</p>}
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Build or buy?</h2>
        <p><strong>Buy </strong>when the workflow is common, a vendor meets your data rules and you need results soon.</p>
        <p><strong>Build </strong>when the workflow sets you apart, you have the data and a team can maintain and evaluate it.</p>
      </section>
      <Calculator />
    </div>
  );
}
