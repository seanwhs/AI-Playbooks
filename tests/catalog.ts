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

// v1.1: kept as an explicit tripwire — adding, renaming, or dropping a lesson
// must be a deliberate update here, never a silent drift with the catalog.
export const EXPECTED_LESSON_IDS: readonly string[] = [
  // Track 1 — Context, Prompting & Knowledge Systems
  'context-compaction',
  'prompt-cache-economy',
  'rag-hybrid-drift',
  'chunking-strategy-drift',
  'guardrail-layered-defense',
  // Track 2 — Tool Use, Routing & Agent Playbooks
  'structured-tool-contracts',
  'tool-loop-deadlock',
  'breaker-half-open-recovery',
  'planner-executor-loops',
  'graceful-degradation',
  'model-router-cascade',
  'semantic-cache-hit',
  // Track 3 — Evals, Reliability & Observability
  'eval-regression-gate',
  'judge-bias-calibration',
  'agentic-eval-outcome-trajectory',
  'failure-triage-observability',
  // Track 4 — Safety, Sandboxes & Human Oversight
  'prompt-injection-defense',
  'sandbox-least-privilege',
  'human-in-loop-break-glass',
  // v1.0 exemplars already listed above: grounding-citation-contracts is in Track 1.
  'grounding-citation-contracts',
];
