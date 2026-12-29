// Runtime Lens switcher — §0.3. Filters runtimeNotes per step; persisted in
// progress storage. When the active lens has no note for the current step,
// LessonView renders the explicit "no material divergence" placeholder.

import type { LensFilter } from '../../hooks/useProgress';
import { cn } from '../../lib/utils';

const LENSES: { id: LensFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'hosted-api', label: 'Hosted APIs' },
  { id: 'open-weights', label: 'Open-Weights' },
  { id: 'agent-runtime', label: 'Agent Runtimes' },
];

export interface RuntimeLensProps {
  value: LensFilter;
  onChange: (lens: LensFilter) => void;
}

export function RuntimeLens({ value, onChange }: RuntimeLensProps): React.JSX.Element {
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Runtime lens">
      {LENSES.map((l) => {
        const active = l.id === value;
        return (
          <button
            key={l.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(l.id)}
            className={cn(
              'rounded-full border px-2.5 py-1 text-xs transition-colors',
              active
                ? 'border-active bg-active/10 font-semibold text-active'
                : 'border-line text-muted hover:text-ink',
            )}
          >
            {l.label}
          </button>
        );
      })}
    </div>
  );
}
