// Course catalog + per-lesson lazy loaders (§2.1: catalog metadata is
// lazy-hydrated; full Lesson objects load in per-route chunks).

import type { Lesson, LessonLoader, LessonMeta, Track } from '../types';

// Metadata lookup tables — declared before `tracks` because meta() runs during
// catalog construction. Tests verify consistency with the exported lessons.
const TITLES: Record<string, string> = {
  'context-compaction': 'Context Compaction & Pinned State',
  'rag-hybrid-drift': 'Hybrid RAG & Reranker Drift',
  'tool-loop-deadlock': 'Tool Loop Deadlocks & Circuit Breakers',
  'model-router-cascade': 'Model Cascades & Escalation',
  'semantic-cache-hit': 'Semantic Cache Hits & Invalidation',
  'planner-executor-loops': 'Planner–Executor–Observer Loops',
  'eval-regression-gate': 'Eval Regression Gates',
  'grounding-citation-contracts': 'Grounding & Citation Contracts',
};

const MINUTES: Record<string, number> = {
  'context-compaction': 14,
  'rag-hybrid-drift': 13,
  'tool-loop-deadlock': 15,
  'model-router-cascade': 6,
  'semantic-cache-hit': 6,
  'planner-executor-loops': 6,
  'eval-regression-gate': 6,
  'grounding-citation-contracts': 5,
};

const DIFFICULTY: Record<string, Lesson['difficulty']> = {
  'context-compaction': 'intermediate',
  'rag-hybrid-drift': 'intermediate',
  'tool-loop-deadlock': 'advanced',
  'model-router-cascade': 'foundational',
  'semantic-cache-hit': 'foundational',
  'planner-executor-loops': 'intermediate',
  'eval-regression-gate': 'foundational',
  'grounding-citation-contracts': 'foundational',
};

const STUBS = new Set([
  'model-router-cascade',
  'semantic-cache-hit',
  'planner-executor-loops',
  'eval-regression-gate',
  'grounding-citation-contracts',
]);

function meta(id: string, blurb: string): LessonMeta {
  return {
    id,
    title: TITLES[id] ?? id,
    minutes: MINUTES[id] ?? 5,
    difficulty: DIFFICULTY[id] ?? 'foundational',
    blurb,
    stub: STUBS.has(id),
  };
}

export const tracks: Track[] = [
  {
    id: 'context-retrieval',
    title: 'Context, Prompting & Knowledge Systems',
    summary:
      'Budgets, compaction, hybrid retrieval, grounding — the knowledge side of reliable LLM features.',
    courses: [
      {
        id: 'c1-context-budgets',
        title: 'Context Budgets & Compaction',
        blurb: 'Keep the window useful as conversations grow.',
        chapters: [
          {
            id: 'c1-ch1',
            title: 'Compaction',
            lessons: [meta('context-compaction', 'Eviction, summarization, and pinned verbatim state.')],
          },
        ],
      },
      {
        id: 'c2-retrieval-grounding',
        title: 'Retrieval & Grounding',
        blurb: 'Hybrid retrieval, reranking, and citation contracts.',
        chapters: [
          {
            id: 'c2-ch1',
            title: 'Hybrid retrieval',
            lessons: [meta('rag-hybrid-drift', 'Dense + lexical fusion with reranker cutoffs.')],
          },
          {
            id: 'c2-ch2',
            title: 'Citation contracts',
            lessons: [meta('grounding-citation-contracts', 'Span quotes and a verifier that blocks.')],
          },
        ],
      },
    ],
  },
  {
    id: 'agents-routing',
    title: 'Tool Use, Routing & Agent Playbooks',
    summary: 'Schemas, loops, breakers, cascades and caches — agent reliability under real failure.',
    courses: [
      {
        id: 'c3-tool-reliability',
        title: 'Tool Loops & Failure Containment',
        blurb: 'Keep agent loops contained when tools misbehave.',
        chapters: [
          {
            id: 'c3-ch1',
            title: 'Deadlocks & breakers',
            lessons: [
              meta('tool-loop-deadlock', 'Retry storms, idempotency, and circuit breakers.'),
              meta('planner-executor-loops', 'Typed plan steps and stop conditions.'),
            ],
          },
        ],
      },
      {
        id: 'c4-routing-caching',
        title: 'Routing & Caching',
        blurb: 'Spend frontier tokens only where they earn.',
        chapters: [
          {
            id: 'c4-ch1',
            title: 'Cascades',
            lessons: [meta('model-router-cascade', 'Classify, route small, escalate on confidence.')],
          },
          {
            id: 'c4-ch2',
            title: 'Semantic caching',
            lessons: [meta('semantic-cache-hit', 'Similarity thresholds and version-stamped invalidation.')],
          },
        ],
      },
    ],
  },
  {
    id: 'evals-reliability',
    title: 'Evals, Reliability & Observability',
    summary: 'Golden datasets, judges, gates and receipts — ship on evidence.',
    courses: [
      {
        id: 'c5-eval-gates',
        title: 'Regression Gates & Judges',
        blurb: 'Block deploys on evidence, not vibes.',
        chapters: [
          {
            id: 'c5-ch1',
            title: 'Gates',
            lessons: [meta('eval-regression-gate', 'Golden suites, asserts, and release gates.')],
          },
        ],
      },
    ],
  },
];

export const lessonLoaders: Record<string, LessonLoader> = {
  'context-compaction': () => import('./lessons/context-compaction').then((m) => ({ lesson: m.lesson })),
  'rag-hybrid-drift': () => import('./lessons/rag-hybrid-drift').then((m) => ({ lesson: m.lesson })),
  'tool-loop-deadlock': () => import('./lessons/tool-loop-deadlock').then((m) => ({ lesson: m.lesson })),
  'model-router-cascade': () => import('./lessons/model-router-cascade').then((m) => ({ lesson: m.lesson })),
  'semantic-cache-hit': () => import('./lessons/semantic-cache-hit').then((m) => ({ lesson: m.lesson })),
  'planner-executor-loops': () => import('./lessons/planner-executor-loops').then((m) => ({ lesson: m.lesson })),
  'eval-regression-gate': () => import('./lessons/eval-regression-gate').then((m) => ({ lesson: m.lesson })),
  'grounding-citation-contracts': () =>
    import('./lessons/grounding-citation-contracts').then((m) => ({ lesson: m.lesson })),
};

export function allLessonMetas(): LessonMeta[] {
  return tracks.flatMap((t) => t.courses.flatMap((c) => c.chapters.flatMap((ch) => ch.lessons)));
}

export function findTrack(id: string | undefined): Track | undefined {
  return tracks.find((t) => t.id === id);
}

export function findCourse(
  id: string | undefined,
): { track: Track; course: Track['courses'][number] } | undefined {
  for (const t of tracks) {
    const course = t.courses.find((c) => c.id === id);
    if (course) return { track: t, course };
  }
  return undefined;
}

export function findLessonMeta(
  id: string | undefined,
): { meta: LessonMeta; track: Track; course: Track['courses'][number] } | undefined {
  for (const t of tracks) {
    for (const c of t.courses) {
      for (const ch of c.chapters) {
        const found = ch.lessons.find((l) => l.id === id);
        if (found) return { meta: found, track: t, course: c };
      }
    }
  }
  return undefined;
}

export type { Lesson };
