// CourseCatalog — the track → course → chapter → lesson grid used on Home and
// Track pages. Progress-aware (completed check, resume step, bookmarks).

import { Link } from 'react-router-dom';
import { BookMarked, CheckCircle2, Clock } from 'lucide-react';
import type { Track } from '../../data/types';
import { useProgress } from '../../hooks/useProgress';
import { cn } from '../../lib/utils';

export function CourseCatalog({ tracks }: { tracks: Track[] }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-10">
      {tracks.map((track) => (
        <section key={track.id} aria-labelledby={`track-${track.id}`}>
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id={`track-${track.id}`} className="text-xl font-bold text-ink">
              <Link to={`/tracks/${track.id}`} className="hover:text-active">
                {track.title}
              </Link>
            </h2>
            <Link to={`/tracks/${track.id}`} className="shrink-0 font-mono text-xs text-muted hover:text-active">
              view track →
            </Link>
          </div>
          <p className="mb-4 max-w-3xl text-sm text-muted">{track.summary}</p>
          <div className="grid gap-4 md:grid-cols-2">
            {track.courses.map((course) => (
              <div key={course.id} className="rounded-xl border border-line bg-surface p-4">
                <h3 className="text-sm font-bold text-ink">{course.title}</h3>
                <p className="mt-0.5 text-xs text-muted">{course.blurb}</p>
                {course.chapters.map((chapter) => (
                  <div key={chapter.id} className="mt-3">
                    <p className="font-mono text-[10px] uppercase tracking-wide text-muted">{chapter.title}</p>
                    <ul className="mt-1.5 flex flex-col gap-1.5">
                      {chapter.lessons.map((l) => (
                        <LessonRow key={l.id} lessonId={l.id} title={l.title} blurb={l.blurb} minutes={l.minutes} difficulty={l.difficulty} stub={l.stub} />
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function LessonRow(props: {
  lessonId: string;
  title: string;
  blurb: string;
  minutes: number;
  difficulty: string;
  stub: boolean;
}): React.JSX.Element {
  const progress = useProgress();
  const p = progress.getLesson(props.lessonId);
  const completed = p?.completed === true;
  const bookmarked = p?.bookmarked === true;
  const resume = (p?.lastStep ?? 0) > 0 && completed === false;

  return (
    <li>
      <Link
        to={`/lessons/${props.lessonId}`}
        className="group flex items-start justify-between gap-3 rounded-lg border border-line px-3 py-2.5 transition-colors hover:border-active/60"
      >
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-ink group-hover:text-active">{props.title}</span>
            {props.stub && <span className="rounded bg-conflict/15 px-1.5 py-0.5 font-mono text-[10px] text-conflict">STUB</span>}
            {completed && (
              <span className="flex items-center gap-1 font-mono text-[10px] text-ok">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> done
              </span>
            )}
            {resume && <span className="font-mono text-[10px] text-muted">resume @ step {(p?.lastStep ?? 0) + 1}</span>}
          </span>
          <span className="mt-0.5 block truncate text-xs text-muted">{props.blurb}</span>
        </span>
        <span className="flex shrink-0 items-center gap-2 font-mono text-[10px] text-muted">
          {bookmarked && <BookMarked className="h-3 w-3 text-active" aria-label="Bookmarked" />}
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" aria-hidden="true" />
            {props.minutes}m
          </span>
          <span
            className={cn(
              'rounded px-1.5 py-0.5',
              props.difficulty === 'advanced' && 'bg-error/10 text-error',
              props.difficulty === 'intermediate' && 'bg-conflict/10 text-conflict',
              props.difficulty === 'foundational' && 'bg-ok/10 text-ok',
            )}
          >
            {props.difficulty}
          </span>
        </span>
      </Link>
    </li>
  );
}
