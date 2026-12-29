// LessonView — orchestrates the player, Runtime Lens, synced code pane,
// narration, sources, and the recap checkpoint (§0.1–§0.7, §4).

import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bookmark, BookmarkCheck, BookOpen, Code2, StickyNote, X } from 'lucide-react';
import type { DiagramStep, Lesson, RuntimeNote } from '../../data/types';
import { DiagramPlayer } from '../diagram/DiagramPlayer';
import { RuntimeLens } from '../diagram/RuntimeLens';
import { useProgress, type LensFilter } from '../../hooks/useProgress';
import { useClampedStepNotice, resolveInitialStep, useStepParamSync } from '../../hooks/useUrlSync';
import { useStepPlayer } from '../../hooks/useStepPlayer';
import { cn } from '../../lib/utils';
import { CheckpointCard } from './CheckpointCard';
import { CodeSyncPane } from './CodeSyncPane';

export interface LessonViewProps {
  lesson: Lesson;
}

type PaneMode = 'notes' | 'code';

export function LessonView({ lesson }: LessonViewProps): React.JSX.Element {
  const progress = useProgress();
  const [params] = useSearchParams();
  const stored = progress.getLesson(lesson.id);
  const dark = useIsDark();

  // Resolved per render (pure + cheap). The player consumes it only in its
  // state initializer, so this is effectively once-per-mount; URL step wins
  // over localStorage per §0.5.
  const resolved = resolveInitialStep(params.get('step'), lesson.steps.length, stored?.lastStep ?? 0);
  useClampedStepNotice(resolved.clamped);

  const [paneOpen, setPaneOpen] = useState<boolean>(false);
  const [paneMode, setPaneMode] = useState<PaneMode>('notes');

  const player = useStepPlayer(lesson.steps.length, resolved.stepIndex, {
    onEscape: () => setPaneOpen(false),
  });

  // Persist last-viewed step (§0.5). setLastStep is a stable useCallback.
  useEffect(() => {
    progress.setLastStep(lesson.id, player.stepIndex);
  }, [lesson.id, player.stepIndex, progress]);
  useStepParamSync(player.stepIndex, lesson.steps.length);

  const step = lesson.steps[player.stepIndex];
  const notes = filterNotes(step?.runtimeNotes ?? [], progress.lens);
  const completed = stored?.completed === true;

  return (
    <article className="mx-auto w-full max-w-6xl px-4 py-6">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-wide text-muted">
            {lesson.minutes} min · {lesson.difficulty}
            {lesson.stub === true && <span className="ml-2 rounded bg-conflict/15 px-1.5 py-0.5 text-conflict">STUB</span>}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-ink">{lesson.title}</h1>
          {lesson.blurb !== undefined && <p className="mt-1 text-sm text-muted">{lesson.blurb}</p>}
        </div>
        <button
          type="button"
          onClick={() => progress.toggleBookmark(lesson.id)}
          aria-pressed={stored?.bookmarked === true}
          aria-label={stored?.bookmarked === true ? 'Remove bookmark' : 'Bookmark this lesson'}
          className="rounded-md border border-line bg-surface p-2 text-muted hover:text-active"
        >
          {stored?.bookmarked === true ? (
            <BookmarkCheck className="h-4 w-4 text-active" aria-hidden="true" />
          ) : (
            <Bookmark className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <DiagramPlayer lesson={lesson} player={player} />

        <aside className="flex min-w-0 flex-col gap-4">
          <div className="flex gap-1" role="tablist" aria-label="Side pane">
            <PaneTab
              active={paneOpen === false || paneMode === 'notes'}
              onClick={() => {
                setPaneMode('notes');
                setPaneOpen(false);
              }}
              icon={<StickyNote className="h-3.5 w-3.5" aria-hidden="true" />}
              label="Notes"
            />
            <PaneTab
              active={paneOpen === true && paneMode === 'code'}
              onClick={() => {
                setPaneMode('code');
                setPaneOpen(true);
              }}
              icon={<Code2 className="h-3.5 w-3.5" aria-hidden="true" />}
              label="Prompts & schemas"
            />
            {paneOpen && (
              <button
                type="button"
                onClick={() => setPaneOpen(false)}
                aria-label="Close drawer (Esc)"
                className="ml-auto rounded-md border border-line bg-surface p-1.5 text-muted hover:text-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {paneOpen === true && paneMode === 'code' ? (
            <CodeSyncPane lesson={lesson} stepIndex={player.stepIndex} dark={dark} />
          ) : (
            <NarrationPanel step={step} />
          )}

          <section aria-label="Runtime lens" className="rounded-xl border border-line bg-surface p-4">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
              <BookOpen className="h-4 w-4 text-muted" aria-hidden="true" /> Runtime Lens
            </h2>
            <RuntimeLens value={progress.lens} onChange={(l: LensFilter) => progress.setLens(l)} />
            <div className="mt-3 flex flex-col gap-2">
              {notes.length === 0 ? (
                <p className="rounded-lg border border-dashed border-line px-3 py-2.5 text-xs text-muted">
                  No material divergence for this runtime at this step.
                </p>
              ) : (
                notes.map((n) => <RuntimeNoteCard key={`${n.runtime}-${n.sourceId}`} note={n} />)
              )}
            </div>
          </section>

          <section aria-label="Primary sources" className="rounded-xl border border-line bg-surface p-4">
            <h2 className="mb-2 text-sm font-semibold text-ink">Primary sources</h2>
            <ul className="flex flex-col gap-1.5">
              {lesson.sources.map((s) => (
                <li key={s.id} className="text-xs">
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-active hover:underline">
                    {s.title}
                  </a>
                  <span className="text-muted">
                    {' '}
                    — {s.authorOrOrg} · {s.sectionOrDoc ?? 'docs'} · accessed {s.accessedAt}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-muted">
              Full registry: <Link to="/sources" className="text-active hover:underline">Sources</Link>
            </p>
          </section>
        </aside>
      </div>

      {player.atEnd === true && (
        <div className="mt-6">
          <CheckpointCard
            lesson={lesson}
            alreadyCompleted={completed}
            onComplete={() => progress.complete(lesson.id, lesson.steps.length)}
          />
        </div>
      )}
    </article>
  );
}

function NarrationPanel({ step }: { step: DiagramStep | undefined }): React.JSX.Element | null {
  if (step === undefined) return null;
  return (
    <section aria-label="Step narration" className="rounded-xl border border-line bg-surface p-4">
      <p className="font-mono text-[11px] uppercase tracking-wide text-muted">{step.id}</p>
      <p className="mt-1 text-sm leading-relaxed text-ink">{step.description}</p>
      <MetricPills step={step} />
    </section>
  );
}

function MetricPills({ step }: { step: DiagramStep }): React.JSX.Element | null {
  const m = step.metrics ?? {};
  const entries = Object.entries(m).filter(([, v]) => (v ?? 0) !== 0);
  if (entries.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {entries.map(([k, v]) => {
        const num = typeof v === 'number' ? v : 0;
        const shown = k === 'estCostUsd' ? `$${num.toFixed(3)}` : `${num > 0 ? '+' : ''}${num}`;
        return (
          <span key={k} className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-muted">
            {k} {shown}
          </span>
        );
      })}
    </div>
  );
}

function RuntimeNoteCard({ note }: { note: RuntimeNote }): React.JSX.Element {
  return (
    <div className="rounded-lg border border-line bg-canvas p-3">
      <p className="font-mono text-[10px] font-semibold uppercase tracking-wide text-active">
        {RUNTIME_LABELS[note.runtime]}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-ink">{note.summary}</p>
      {note.diffDetail !== undefined && <p className="mt-1 text-[11px] text-muted">{note.diffDetail}</p>}
    </div>
  );
}

const RUNTIME_LABELS: Record<RuntimeNote['runtime'], string> = {
  'hosted-api': 'Hosted APIs',
  'open-weights': 'Open-Weights / Self-Hosted',
  'agent-runtime': 'Agent / Workflow Runtimes',
};

function PaneTab({
  active,
  onClick,
  label,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  icon: React.ReactNode;
}): React.JSX.Element {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        'flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs transition-colors',
        active ? 'border-active bg-active/10 font-semibold text-active' : 'border-line text-muted hover:text-ink',
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function filterNotes(notes: RuntimeNote[], lens: LensFilter): RuntimeNote[] {
  if (lens === 'all') return notes;
  return notes.filter((n) => n.runtime === lens);
}

/** Tracks the theme class on <html> so Shiki themes match. */
function useIsDark(): boolean {
  const [dark, setDark] = useState<boolean>(() => document.documentElement.classList.contains('dark'));
  useEffect(() => {
    const observer = new MutationObserver(() => {
      setDark(document.documentElement.classList.contains('dark'));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);
  return dark;
}
