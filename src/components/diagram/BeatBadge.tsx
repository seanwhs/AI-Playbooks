// Beat badge + beat-grouped timeline — §0.2 five-beat arc UI.
// The scrubber groups tick segments by beat; each segment is clickable.

import { BEAT_LABELS, BEAT_ORDER } from '../../data/types';
import type { Beat, Lesson } from '../../data/types';
import { cn } from '../../lib/utils';

const BEAT_COLOR: Record<Beat, string> = {
  problem: 'var(--c-conflict)',
  technique: 'var(--c-active)',
  insight: 'var(--c-ok)',
  case: 'var(--c-error)',
  recap: 'var(--c-active)',
};

export function BeatBadge({ beat }: { beat: Beat }): React.JSX.Element {
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide"
      style={{ color: BEAT_COLOR[beat], backgroundColor: 'color-mix(in srgb, ' + BEAT_COLOR[beat] + ' 14%, transparent)', border: '1px solid ' + BEAT_COLOR[beat] }}
    >
      {BEAT_LABELS[beat]}
    </span>
  );
}

export interface BeatTrackProps {
  lesson: Lesson;
  stepIndex: number;
  onJump: (index: number) => void;
}

export function BeatTrack({ lesson, stepIndex, onJump }: BeatTrackProps): React.JSX.Element {
  // Contiguous beat runs (enforced by Gate V4).
  const runs: { beat: Beat; start: number; count: number }[] = [];
  for (const step of lesson.steps) {
    const last = runs[runs.length - 1];
    if (last && last.beat === step.beat) {
      last.count += 1;
    } else {
      runs.push({ beat: step.beat, start: runs.reduce((acc, r) => acc + r.count, 0), count: 1 });
    }
  }
  const total = lesson.steps.length;
  return (
    <div className="flex w-full gap-1" role="group" aria-label="Lesson beats">
      {runs.map((run, i) => {
        const active = stepIndex >= run.start && stepIndex < run.start + run.count;
        const firstStep = lesson.steps[run.start];
        return (
          <button
            key={`${run.beat}-${i}`}
            type="button"
            onClick={() => onJump(run.start)}
            aria-label={`Jump to ${BEAT_LABELS[run.beat]} beat (step ${run.start + 1})`}
            aria-current={active ? 'step' : undefined}
            className={cn(
              'group relative h-6 min-w-0 rounded-md border font-mono text-[10px] uppercase tracking-wide transition-colors',
              active ? 'font-bold' : 'text-muted hover:text-ink',
            )}
            style={{
              flexGrow: run.count / total,
              flexBasis: 0,
              borderColor: active ? BEAT_COLOR[run.beat] : 'var(--c-line)',
              backgroundColor: active ? 'color-mix(in srgb, ' + BEAT_COLOR[run.beat] + ' 12%, transparent)' : 'transparent',
              color: active ? BEAT_COLOR[run.beat] : undefined,
            }}
            title={firstStep?.label}
          >
            <span className="block truncate px-1.5 leading-6">{BEAT_LABELS[run.beat]}</span>
          </button>
        );
      })}
    </div>
  );
}

export { BEAT_ORDER };
