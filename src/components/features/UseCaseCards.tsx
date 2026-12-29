import { areas, type UseCase } from '../../data/usecases';

export function UseCaseCards({ items }: { items: UseCase[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {items.map((u) => (
        <li key={u.area + u.name} className="rounded-2xl border border-line bg-surface p-4">
          <h3 className="font-semibold">{u.name}</h3>
          <p className="text-sm text-muted">{areas[u.area]}, {u.effort.toLowerCase()}, {u.type.toLowerCase()} data, {u.sens.toLowerCase()}</p>
          <p className="mt-2">{u.how}.</p>
          <p className="text-sm"><strong>Measure: </strong>{u.measure}</p>
        </li>
      ))}
    </ul>
  );
}
