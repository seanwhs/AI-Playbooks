// Lesson page — lazy-hydrates the lesson data chunk (§2.1) and renders
// LessonView. Unknown ids hit the §10 NotFound contract.

import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { lessonLoaders } from '../data/tracks';
import type { Lesson } from '../data/types';
import { LessonView } from '../components/features/LessonView';
import { NotFound } from './NotFound';

type Status = 'loading' | 'ready' | 'missing' | 'error';

export default function LessonPage(): React.JSX.Element {
  const { lessonId } = useParams<{ lessonId: string }>();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [err, setErr] = useState<unknown>(null);

  useEffect(() => {
    let alive = true;
    setStatus('loading');
    setLesson(null);
    const loader = lessonId !== undefined ? lessonLoaders[lessonId] : undefined;
    if (loader === undefined) {
      setStatus('missing');
      return;
    }
    loader()
      .then((m) => {
        if (!alive) return;
        setLesson(m.lesson);
        setStatus('ready');
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setErr(e);
        setStatus('error');
      });
    return () => {
      alive = false;
    };
  }, [lessonId]);

  if (status === 'missing') return <NotFound message="That lesson does not exist (or its id is wrong)." />;
  if (status === 'error') throw err instanceof Error ? err : new Error(String(err));
  if (lesson === null) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center" aria-busy="true">
        <p className="font-mono text-sm text-muted">Loading lesson…</p>
      </div>
    );
  }
  return <LessonView key={lesson.id} lesson={lesson} />;
}
