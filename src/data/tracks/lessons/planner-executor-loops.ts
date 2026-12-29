// Stub lesson (§7.2): planner-executor-loops — "Planner–Executor–Observer Loops".
// Valid 5-beat arc; marked `stub: true` in the catalog.

import { edge, node, patchMany, scene, callout } from '../../scenes/common';
import { source } from '../../sources';
import type {
  DiagramStep,
  Lesson,
  NodeState,
  RemovedNodeIdsByStep,
  SceneBuilder,
  SceneNode,
  SceneSpec,
} from '../../types';

function task(state?: NodeState): SceneNode {
  return node('task', 'message', 'Task Brief', 24, 190, 160, 64, { sublabel: 'goal + budget', state });
}

function planner(state?: NodeState, sublabel?: string): SceneNode {
  return node('planner', 'tool', 'Planner', 260, 80, 190, 64, { sublabel: sublabel ?? 'typed steps', state });
}

function executor(state?: NodeState): SceneNode {
  return node('executor', 'tool', 'Executor', 260, 220, 190, 64, { sublabel: 'one step at a time', state });
}

function observer(state?: NodeState, sublabel?: string): SceneNode {
  return node('observer', 'judge', 'Observer', 520, 150, 190, 64, { sublabel: sublabel ?? 'criteria check', state });
}

function answer(state?: NodeState): SceneNode {
  return node('answer', 'message', 'Result', 770, 150, 180, 64, { state });
}

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-task-plan', 'task', 'planner', 'prompt-flow'),
    edge('e-plan-exec', 'planner', 'executor', 'tool-call', { label: 'step n' }),
    edge('e-exec-obs', 'executor', 'observer', 'retrieval', { label: 'observation' }),
    edge('e-obs-plan', 'observer', 'planner', 'fallback', { label: 'revise' }),
    edge('e-obs-answer', 'observer', 'answer', 'prompt-flow', { label: 'done' }),
  ];
}

function s1(): SceneSpec {
  return scene(
    [task('active'), planner('conflict'), executor('conflict'), observer('idle'), answer('conflict')],
    patchMany(baseEdges(), { 'e-task-plan': { state: 'active' }, 'e-plan-exec': { state: 'conflict' } }),
    [],
    callout(
      40,
      356,
      'One giant prompt plans and acts in a single breath.\nBy step 4 the model has forgotten step 1.',
      'warn',
    ),
  );
}

function s2(): SceneSpec {
  return scene(
    [task('active'), planner('conflict'), executor('conflict'), observer('conflict'), answer()],
    patchMany(baseEdges(), { 'e-plan-exec': { state: 'conflict' }, 'e-obs-plan': { state: 'conflict' } }),
    [],
    callout(
      40,
      356,
      'No stop condition: the loop re-plans forever.\nMax steps? Nobody set one.',
      'error',
    ),
  );
}

function s3(): SceneSpec {
  return scene(
    [task('active'), planner('active'), executor('active'), observer('active'), answer()],
    patchMany(baseEdges(), { 'e-task-plan': { state: 'active' }, 'e-plan-exec': { state: 'active' }, 'e-exec-obs': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      'Typed plan steps: {id, action, args, done_criteria}.\nThe executor runs one step; the observer grades it.',
      'info',
    ),
  );
}

function s4(): SceneSpec {
  return scene(
    [task(), planner('mutated', 'plan v2'), executor('active'), observer('active'), answer()],
    patchMany(baseEdges(), { 'e-plan-exec': { state: 'active', label: 's2b' }, 'e-exec-obs': { state: 'active' }, 'e-obs-plan': { state: 'active', label: 'revise 1/1' } }),
    [],
    callout(
      40,
      356,
      'Stop conditions: max 5 steps, $0.05 budget,\nrevise only when done_criteria fails.',
      'ok',
    ),
  );
}

function s5(): SceneSpec {
  return scene(
    [task(), planner('hit', 'plan v2 ✓'), executor('hit'), observer('hit'), answer('hit')],
    patchMany(baseEdges(), { 'e-exec-obs': { state: 'active' }, 'e-obs-answer': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      'Decision rule: plan → execute → observe as separate roles,\ntyped steps, hard budgets, revise only against criteria.',
      'ok',
    ),
  );
}

function s5case(): SceneSpec {
  return scene(
    [task('active'), planner('conflict', 'revises 3/3'), executor('conflict'), observer('conflict'), answer()],
    patchMany(baseEdges(), { 'e-plan-exec': { state: 'conflict' }, 'e-obs-plan': { state: 'conflict', label: 'revise 3/3' } }),
    [],
    callout(
      40,
      356,
      'Criteria kept failing and the revise budget ran out.\nThe task parks with a partial report instead of looping forever.',
      'error',
    ),
  );
}

export const buildScene: SceneBuilder = (stepIndex: number): SceneSpec => {
  switch (stepIndex) {
    case 0:
      return s1();
    case 1:
      return s2();
    case 2:
      return s3();
    case 3:
      return s4();
    case 4:
      return s5case();
    default:
      return s5();
  }
};

export const removedNodeIdsByStep: RemovedNodeIdsByStep = {};

type StepMeta = Omit<DiagramStep, 'scene'>;

const META: StepMeta[] = [
  {
    id: 'pe-01',
    beat: 'problem',
    label: 'One prompt does everything',
    description:
      'A single prompt plans, acts, and reports in one breath. Attention drifts across steps and early decisions rot.',
    codeRef: { snippetId: 'plan-json', highlightLines: [2, 3] },
    metrics: { tokensIn: 3200, estCostUsd: 0.015, latencyMs: 3100 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary: 'ReAct establishes the floor: reason → act → observe as distinct turns.',
        sourceId: 'react-2023',
      },
    ],
  },
  {
    id: 'pe-02',
    beat: 'problem',
    label: 'Unbounded loop',
    description:
      'No stop condition: the loop re-plans forever and burns budget. Max steps? Nobody set one.',
    codeRef: { snippetId: 'trace-planner', highlightLines: [1, 2, 3, 4] },
    metrics: { toolCalls: 4, retries: 4, estCostUsd: 0.021, latencyMs: 4200 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary: 'Cap model turns in app code — the provider will happily loop with you.',
        sourceId: 'anthropic-tool-use',
      },
    ],
  },
  {
    id: 'pe-03',
    beat: 'technique',
    label: 'Split the roles',
    description:
      'Typed plan steps {id, action, args, done_criteria}; the executor runs one step and the observer grades it.',
    codeRef: { snippetId: 'plan-json', highlightLines: [3, 4, 5, 6, 7, 8] },
    metrics: { toolCalls: 1, estCostUsd: 0.004, latencyMs: 1100 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary: 'Constrained decoding keeps the plan JSON valid on your own stack.',
        sourceId: 'vllm-structured-outputs',
      },
    ],
  },
  {
    id: 'pe-04',
    beat: 'insight',
    label: 'Stop conditions',
    description:
      'Max 5 steps, $0.05 budget, revise only when done_criteria fails — and at most once per step.',
    codeRef: { snippetId: 'trace-planner', highlightLines: [4, 5, 6, 7] },
    metrics: { retries: 1, estCostUsd: 0.003, latencyMs: 800 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary: 'Durable execution parks between steps and resumes with full state.',
        sourceId: 'temporal-activities',
      },
    ],
  },
  {
    id: 'pe-05',
    beat: 'case',
    label: 'Revise budget exhausted',
    description:
      'done_criteria kept failing and the revision budget ran out. The loop parks the task with a partial report and an owner — it does not spin forever.',
    codeRef: { snippetId: 'plan-json', highlightLines: [9] },
    metrics: { retries: 2, estCostUsd: 0.006, latencyMs: 900 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary: 'Durable execution parks the workflow; a human resumes it with full state.',
        sourceId: 'temporal-activities',
      },
    ],
  },
  {
    id: 'pe-06',
    beat: 'recap',
    label: 'Loop decision rule',
    description:
      'Plan, execute, and observe as separate roles with typed steps, hard budgets, and criteria-driven revision.',
    codeRef: { snippetId: 'plan-json', highlightLines: [9] },
    metrics: {},
  },
];

const snippets: Lesson['snippets'] = {
  'plan-json': {
    lang: 'json',
    title: 'Typed plan (v1)',
    code: `{
  "task": "Reconcile October invoices vs ledger",
  "steps": [
    { "id": "s1", "action": "fetch_invoices", "args": { "month": "2026-10" },
      "done_criteria": "count > 0" },
    { "id": "s2", "action": "match_ledger", "args": { "tolerance_cents": 0 },
      "done_criteria": "unmatched < 5" }
  ],
  "budget": { "max_steps": 5, "max_cost_usd": 0.05 }
}`,
  },
  'trace-planner': {
    lang: 'text',
    title: 'Redacted trace: plan → revise → report',
    code: `:: plan v1: 3 steps (fetch, match, report)
→ s1 fetch_invoices → 214 rows ✓ (done_criteria met)
→ s2 match_ledger → 9 unmatched ✗ (> 5)
:: observer: criteria failed → revise (1/1 allowed)
:: plan v2: add s2b group_by_counterparty
→ s2b → 3 unmatched ✓
✓ report emitted · 4 steps of 5 · $0.038 of $0.05`,
  },
};

export const lesson: Lesson = {
  id: 'planner-executor-loops',
  title: 'Planner–Executor–Observer Loops',
  minutes: 6,
  difficulty: 'intermediate',
  blurb: 'Typed plan steps, observation-driven revision, and the stop conditions that prevent deadlocks.',
  stub: true,
  prereqs: [],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [source('react-2023'), source('temporal-activities'), source('anthropic-tool-use'), source('vllm-structured-outputs')],
  checkpointQuestion: {
    prompt:
      'The observer sees done_criteria fail on step 2 of 5, with budget remaining. What should the planner do?',
    options: [
      'Declare the task complete and report partial results',
      'Revise the plan (e.g., add a grouping step) and continue within budget',
      'Restart from step 1 with the original plan',
      'Keep revising indefinitely until the criteria pass',
    ],
    correctIndex: 1,
    explanation:
      'Observation-driven revision with hard caps (steps, cost) is the loop discipline; unbounded revision is exactly the deadlock this lesson prevents.',
  },
};
