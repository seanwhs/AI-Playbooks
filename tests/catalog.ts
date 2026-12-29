// Shared test helpers: load the full catalog of lessons eagerly.

import { allLessonMetas, lessonLoaders } from '../src/data/tracks';
import type { Lesson, LessonMeta } from '../src/data/types';

export async function loadAllLessons(): Promise<Lesson[]> {
  const lessons = await Promise.all(
    Object.values(lessonLoaders).map((load) => load().then((m) => m.lesson)),
  );
  return lessons;
}

export async function loadLesson(id: string): Promise<Lesson> {
  const loader = lessonLoaders[id];
  if (loader === undefined) throw new Error(`Unknown lesson id in tests: ${id}`);
  return (await loader()).lesson;
}

export function loadAllMetas(): LessonMeta[] {
  return allLessonMetas();
}

export const EXPECTED_LESSON_IDS: readonly string[] = [
  'context-compaction',
  'rag-hybrid-drift',
  'tool-loop-deadlock',
  'model-router-cascade',
  'semantic-cache-hit',
  'planner-executor-loops',
  'eval-regression-gate',
  'grounding-citation-contracts',
];
