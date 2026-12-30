// Course catalog + per-lesson lazy loaders (§2.1: catalog metadata is
// lazy-hydrated; full Lesson objects load in per-route chunks).

import type { Lesson, LessonLoader, LessonMeta, Track } from '../types';

// Metadata lookup tables — declared before `tracks` because meta() runs during
// catalog construction. Tests verify consistency with the exported lessons.
const TITLES: Record<string, string> = {
  'context-compaction': 'Context Compaction & Pinned State',
  'prompt-cache-economy': 'Prompt Cache Economy Across Turns',
  'rag-hybrid-drift': 'Hybrid RAG & Reranker Drift',
  'chunking-strategy-drift': 'Chunking Strategy Drift & Late Chunking',
  'guardrail-layered-defense': 'Layered Guardrails & Fail-Closed Design',
  'tool-loop-deadlock': 'Tool Loop Deadlocks & Circuit Breakers',
  'breaker-half-open-recovery': 'Breaker Recovery, Bulkheads & Backpressure',
  'structured-tool-contracts': 'Tool Schema Contracts & Structured Output',
  'graceful-degradation': 'Graceful Degradation & Fallback Ladders',
  'model-router-cascade': 'Model Cascades & Escalation',
  'semantic-cache-hit': 'Semantic Cache Hits & Invalidation',
  'planner-executor-loops': 'Planner–Executor–Observer Loops',
  'eval-regression-gate': 'Eval Regression Gates',
  'judge-bias-calibration': 'LLM Judges: Position Bias & Calibration',
  'agentic-eval-outcome-trajectory': 'Agentic Evals: Outcome vs. Trajectory',
  'failure-triage-observability': 'Failure Triage & Open Telemetry',
  'grounding-citation-contracts': 'Grounding & Citation Contracts',
  'prompt-injection-defense': 'Indirect Prompt Injection & Trust Boundaries',
  'sandbox-least-privilege': 'Sandboxing, Least Privilege & Blast Radius',
  'human-in-loop-break-glass': 'Human-in-the-Loop & Break-Glass Approvals',
};

const MINUTES: Record<string, number> = {
  'context-compaction': 14,
  'prompt-cache-economy': 12,
  'rag-hybrid-drift': 13,
  'chunking-strategy-drift': 12,
  'guardrail-layered-defense': 12,
  'tool-loop-deadlock': 15,
  'breaker-half-open-recovery': 12,
  'structured-tool-contracts': 12,
  'graceful-degradation': 11,
  'model-router-cascade': 11,
  'semantic-cache-hit': 11,
  'planner-executor-loops': 12,
  'eval-regression-gate': 11,
  'judge-bias-calibration': 12,
  'agentic-eval-outcome-trajectory': 12,
  'failure-triage-observability': 11,
  'grounding-citation-contracts': 11,
  'prompt-injection-defense': 14,
  'sandbox-least-privilege': 12,
  'human-in-loop-break-glass': 12,
};

const DIFFICULTY: Record<string, Lesson['difficulty']> = {
  'context-compaction': 'intermediate',
  'prompt-cache-economy': 'intermediate',
  'rag-hybrid-drift': 'intermediate',
  'chunking-strategy-drift': 'intermediate',
  'guardrail-layered-defense': 'advanced',
  'tool-loop-deadlock': 'advanced',
  'breaker-half-open-recovery': 'advanced',
  'structured-tool-contracts': 'intermediate',
  'graceful-degradation': 'intermediate',
  'model-router-cascade': 'intermediate',
  'semantic-cache-hit': 'foundational',
  'planner-executor-loops': 'intermediate',
  'eval-regression-gate': 'intermediate',
  'judge-bias-calibration': 'advanced',
  'agentic-eval-outcome-trajectory': 'intermediate',
  'failure-triage-observability': 'intermediate',
  'grounding-citation-contracts': 'foundational',
  'prompt-injection-defense': 'advanced',
  'sandbox-least-privilege': 'advanced',
  'human-in-loop-break-glass': 'intermediate',
};

// v1.1: every lesson ships at full maturity (≥10 steps). The `stub` flag is
// kept in the model so future scaffolds remain possible; none are shipped.
const STUBS = new Set<string>([]);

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
      'Budgets, compaction, cache economics, hybrid retrieval, chunking, and layered guardrails — the knowledge side of reliable LLM features.',
    courses: [
      {
        id: 'c1-context-budgets',
        title: 'Context Budgets, Compaction & Cache Economics',
        blurb: 'Keep the window useful — and cheap — as conversations grow.',
        chapters: [
          {
            id: 'c1-ch1',
            title: 'Compaction',
            lessons: [meta('context-compaction', 'Eviction, summarization, and pinned verbatim state.')],
          },
          {
            id: 'c1-ch2',
            title: 'Cache economy',
            lessons: [
              meta('prompt-cache-economy', 'Breakpoints, TTLs, and the append-only discipline that pays them.'),
            ],
          },
        ],
      },
      {
        id: 'c2-retrieval-grounding',
        title: 'Retrieval, Chunking & Grounding',
        blurb: 'Hybrid retrieval, chunk boundaries, citation contracts, and the guardrails around them.',
        chapters: [
          {
            id: 'c2-ch1',
            title: 'Hybrid retrieval',
            lessons: [meta('rag-hybrid-drift', 'Dense + lexical fusion with reranker cutoffs.')],
          },
          {
            id: 'c2-ch2',
            title: 'Chunking',
            lessons: [
              meta('chunking-strategy-drift', 'Fixed windows split facts; late chunking keeps sentences whole.'),
            ],
          },
          {
            id: 'c2-ch3',
            title: 'Citation contracts',
            lessons: [meta('grounding-citation-contracts', 'Span quotes and a verifier that blocks.')],
          },
          {
            id: 'c2-ch4',
            title: 'Guardrails',
            lessons: [
              meta('guardrail-layered-defense', 'Classifiers, schema gates, and output scrubbers in layers.'),
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'agents-routing',
    title: 'Tool Use, Routing & Agent Playbooks',
    summary:
      'Schemas, loops, breakers, fallback ladders, cascades and caches — agent reliability under real failure.',
    courses: [
      {
        id: 'c3-tool-reliability',
        title: 'Tool Loops & Failure Containment',
        blurb: 'Keep agent loops contained when tools misbehave.',
        chapters: [
          {
            id: 'c3-ch1',
            title: 'Contracts',
            lessons: [
              meta('structured-tool-contracts', 'Poka-yoke schemas, repair loops, and validated arguments.'),
            ],
          },
          {
            id: 'c3-ch2',
            title: 'Deadlocks & breakers',
            lessons: [
              meta('tool-loop-deadlock', 'Retry storms, idempotency, and circuit breakers.'),
              meta('breaker-half-open-recovery', 'Half-open probes, bulkheads, and request shedding.'),
            ],
          },
          {
            id: 'c3-ch3',
            title: 'Loops & degradation',
            lessons: [
              meta('planner-executor-loops', 'Typed plan steps and stop conditions.'),
              meta('graceful-degradation', 'Fallback ladders: cached, cheaper, partial, hand off.'),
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
    summary: 'Golden datasets, calibrated judges, trajectory scoring, gates and traces — ship on evidence.',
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
          {
            id: 'c5-ch2',
            title: 'Judges',
            lessons: [
              meta('judge-bias-calibration', 'Position/verbosity bias and human calibration.'),
            ],
          },
          {
            id: 'c5-ch3',
            title: 'Agentic evals',
            lessons: [
              meta('agentic-eval-outcome-trajectory', 'Outcome vs. trajectory scoring and pass^k reliability.'),
            ],
          },
        ],
      },
      {
        id: 'c6-observability',
        title: 'Observability & Failure Triage',
        blurb: 'Find the layer that broke before the pager burns.',
        chapters: [
          {
            id: 'c6-ch1',
            title: 'Triage',
            lessons: [
              meta('failure-triage-observability', 'Spans, quality signals, and bisecting the failure stage.'),
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'safety-guardrails',
    title: 'Safety, Sandboxes & Human Oversight',
    summary:
      'Trust boundaries, least privilege, and approval gates — what OWASP and MITRE ATLAS say breaks, shown step by step.',
    courses: [
      {
        id: 'c7-attack-awareness',
        title: 'Attack Surfaces & Mitigations',
        blurb: 'Assume every fetched byte is hostile input.',
        chapters: [
          {
            id: 'c7-ch1',
            title: 'Injection',
            lessons: [
              meta('prompt-injection-defense', 'Indirect injection, plan-before-read, fail-closed layers.'),
            ],
          },
          {
            id: 'c7-ch2',
            title: 'Containment',
            lessons: [
              meta('sandbox-least-privilege', 'Scoped credentials, egress allowlists, blast radius.'),
            ],
          },
        ],
      },
      {
        id: 'c8-human-oversight',
        title: 'Human-in-the-Loop Patterns',
        blurb: 'Keep a person on the decisions that cannot be undone.',
        chapters: [
          {
            id: 'c8-ch1',
            title: 'Approvals',
            lessons: [
              meta('human-in-loop-break-glass', 'Risk tiers, dry-run diffs, and break-glass receipts.'),
            ],
          },
        ],
      },
    ],
  },
];

export const lessonLoaders: Record<string, LessonLoader> = {
  'context-compaction': () => import('./lessons/context-compaction').then((m) => ({ lesson: m.lesson })),
  'prompt-cache-economy': () => import('./lessons/prompt-cache-economy').then((m) => ({ lesson: m.lesson })),
  'rag-hybrid-drift': () => import('./lessons/rag-hybrid-drift').then((m) => ({ lesson: m.lesson })),
  'chunking-strategy-drift': () =>
    import('./lessons/chunking-strategy-drift').then((m) => ({ lesson: m.lesson })),
  'guardrail-layered-defense': () =>
    import('./lessons/guardrail-layered-defense').then((m) => ({ lesson: m.lesson })),
  'tool-loop-deadlock': () => import('./lessons/tool-loop-deadlock').then((m) => ({ lesson: m.lesson })),
  'breaker-half-open-recovery': () =>
    import('./lessons/breaker-half-open-recovery').then((m) => ({ lesson: m.lesson })),
  'structured-tool-contracts': () =>
    import('./lessons/structured-tool-contracts').then((m) => ({ lesson: m.lesson })),
  'graceful-degradation': () => import('./lessons/graceful-degradation').then((m) => ({ lesson: m.lesson })),
  'model-router-cascade': () => import('./lessons/model-router-cascade').then((m) => ({ lesson: m.lesson })),
  'semantic-cache-hit': () => import('./lessons/semantic-cache-hit').then((m) => ({ lesson: m.lesson })),
  'planner-executor-loops': () => import('./lessons/planner-executor-loops').then((m) => ({ lesson: m.lesson })),
  'eval-regression-gate': () => import('./lessons/eval-regression-gate').then((m) => ({ lesson: m.lesson })),
  'judge-bias-calibration': () => import('./lessons/judge-bias-calibration').then((m) => ({ lesson: m.lesson })),
  'agentic-eval-outcome-trajectory': () =>
    import('./lessons/agentic-eval-outcome-trajectory').then((m) => ({ lesson: m.lesson })),
  'failure-triage-observability': () =>
    import('./lessons/failure-triage-observability').then((m) => ({ lesson: m.lesson })),
  'grounding-citation-contracts': () =>
    import('./lessons/grounding-citation-contracts').then((m) => ({ lesson: m.lesson })),
  'prompt-injection-defense': () =>
    import('./lessons/prompt-injection-defense').then((m) => ({ lesson: m.lesson })),
  'sandbox-least-privilege': () => import('./lessons/sandbox-least-privilege').then((m) => ({ lesson: m.lesson })),
  'human-in-loop-break-glass': () =>
    import('./lessons/human-in-loop-break-glass').then((m) => ({ lesson: m.lesson })),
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
