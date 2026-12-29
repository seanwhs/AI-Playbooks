// Course page — a course's chapters and lessons with progress.

import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Clock } from 'lucide-react';
import { findCourse } from '../data/tracks';
import { useProgress } from '../hooks/useProgress';
import { NotFound } from './NotFound';

export default function CoursePage(): React.JSX.Element {
  const { courseId } = useParams<{ courseId: string }>();
  const found = findCourse(courseId);
  const progress = useProgress();

  if (found === undefined) {
    return <NotFound message="That course does not exist." />;
  }

  const { track, course } = found;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10">
      <p className="font-mono text-xs uppercase tracking-wide text-muted">
        <Link to={`/tracks/${track.id}`} className="hover:text-active">{track.title}</Link> / course
      </p>
      <h1 className="mt-2 text-3xl font-extrabold text-ink">{course.title}</h1>
      <p className="mt-2 text-muted">{course.blurb}</p>

      <div className="mt-8 flex flex-col gap-8">
        {course.chapters.map((chapter) => (
          <section key={chapter.id} aria-labelledby={`ch-${chapter.id}`}>
            <h2 id={`ch-${chapter.id}`} className="font-mono text-xs uppercase tracking-wide text-muted">
              {chapter.title}
            </h2>
            <ul className="mt-3 flex flex-col gap-2">
              {chapter.lessons.map((l) => {
                const p = progress.getLesson(l.id);
                return (
                  <li key={l.id}>
                    <Link
                      to={`/lessons/${l.id}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3 hover:border-active/60"
                    >
                      <span>
                        <span className="block font-semibold text-ink">{l.title}</span>
                        <span className="block text-xs text-muted">{l.blurb}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-3 font-mono text-xs text-muted">
                        {p?.completed === true && (
                          <span className="flex items-center gap-1 text-ok">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> done
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" /> {l.minutes}m
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
