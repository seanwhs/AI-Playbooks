// CheckpointCard — recap quiz (§4): one question at the end of the recap beat.
// Wrong answers show the explanation with a Retry action; a correct answer
// unlocks `completed` for the lesson (§0.5).

import { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import type { Lesson } from '../../data/types';
import { cn } from '../../lib/utils';

export interface CheckpointCardProps {
  lesson: Lesson;
  alreadyCompleted: boolean;
  onComplete: () => void;
}

export function CheckpointCard({ lesson, alreadyCompleted, onComplete }: CheckpointCardProps): React.JSX.Element | null {
  const quiz = lesson.checkpointQuestion;
  const [selected, setSelected] = useState<number | null>(null);
  const [revealed, setRevealed] = useState<boolean>(false);

  if (quiz === undefined) return null;

  const correct = selected !== null && selected === quiz.correctIndex;

  const handleSubmit = (): void => {
    setRevealed(true);
    if (selected === quiz.correctIndex) {
      onComplete();
    }
  };

  const retry = (): void => {
    setSelected(null);
    setRevealed(false);
  };

  return (
    <section aria-labelledby="checkpoint-heading" className="rounded-xl border border-line bg-surface p-5">
      <h2 id="checkpoint-heading" className="text-sm font-semibold uppercase tracking-wide text-muted">
        Quick checkpoint
      </h2>
      {alreadyCompleted && revealed === false && (
        <p className="mt-2 flex items-center gap-2 text-sm text-ok">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Lesson completed — checkpoint passed.
        </p>
      )}
      <fieldset className="mt-3">
        <legend className="text-base font-semibold text-ink">{quiz.prompt}</legend>
        <div className="mt-3 flex flex-col gap-2">
          {quiz.options.map((opt, i) => {
            const isSelected = selected === i;
            const showState = revealed && isSelected;
            return (
              <label
                key={i}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors',
                  isSelected ? 'border-active bg-active/5' : 'border-line hover:border-active/50',
                  showState === true && (i === quiz.correctIndex ? 'border-ok bg-ok/5' : 'border-error bg-error/5'),
                )}
              >
                <input
                  type="radio"
                  name={`checkpoint-${lesson.id}`}
                  value={i}
                  checked={isSelected}
                  onChange={() => setSelected(i)}
                  className="accent-[var(--c-active)]"
                />
                <span className="text-ink">{opt}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="mt-4 flex items-center gap-3">
        {revealed === false && (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={selected === null}
            className="rounded-md border border-active bg-active/10 px-4 py-2 text-sm font-semibold text-active disabled:cursor-not-allowed disabled:opacity-40"
          >
            Check answer
          </button>
        )}
        {revealed === true && correct === false && (
          <button
            type="button"
            onClick={retry}
            className="rounded-md border border-conflict bg-conflict/10 px-4 py-2 text-sm font-semibold text-conflict"
          >
            Retry
          </button>
        )}
        {revealed === true && correct === true && (
          <p className="flex items-center gap-2 text-sm font-semibold text-ok">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Correct — lesson marked complete.
          </p>
        )}
      </div>
      {revealed === true && correct === false && (
        <div className="mt-3 flex gap-2 rounded-lg border border-error bg-error/5 p-3 text-sm text-ink">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-hidden="true" />
          <p>
            <span className="font-semibold">Not quite.</span> {quiz.explanation}
          </p>
        </div>
      )}
      {revealed === true && correct === true && (
        <p className="mt-3 rounded-lg border border-ok bg-ok/5 p-3 text-sm text-ink">{quiz.explanation}</p>
      )}
    </section>
  );
}
