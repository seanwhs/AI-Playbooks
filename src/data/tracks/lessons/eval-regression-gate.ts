// Stub lesson (§7.2): eval-regression-gate — "Eval Regression Gates".
// Valid 5-beat arc; marked `stub: true` in the catalog.

import { edge, node, patch, patchMany, scene, callout } from '../../scenes/common';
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

function suite(state?: NodeState): SceneNode {
  return node('suite', 'cache', 'Golden Suite', 60, 80, 200, 64, { sublabel: '214 pinned cases', state });
}

function runner(state?: NodeState): SceneNode {
  return node('runner', 'tool', 'Eval Runner', 320, 80, 180, 64, { sublabel: 'nightly', state });
}

function assert(state?: NodeState): SceneNode {
  return node('assert', 'tool', 'Deterministic Asserts', 320, 200, 180, 64, { sublabel: 'schema · must-cite', state });
}

function judge(state?: NodeState): SceneNode {
  return node('judge', 'judge', 'LLM Judge', 320, 320, 180, 64, { sublabel: 'rubric v4', state });
}

function gate(state?: NodeState, sublabel?: string): SceneNode {
  return node('gate', 'checkpoint', 'Release Gate', 580, 150, 180, 64, { sublabel: sublabel ?? 'pass ≥ 0.92', state });
}

function report(state?: NodeState): SceneNode {
  return node('report', 'message', 'Run Receipt', 780, 150, 170, 64, { state });
}

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-suite-run', 'suite', 'runner', 'retrieval'),
    edge('e-run-assert', 'runner', 'assert', 'prompt-flow'),
    edge('e-run-judge', 'runner', 'judge', 'prompt-flow'),
    edge('e-assert-gate', 'assert', 'gate', 'checkpoint'),
    edge('e-judge-gate', 'judge', 'gate', 'checkpoint'),
    edge('e-gate-report', 'gate', 'report', 'prompt-flow'),
  ];
}

function s1(): SceneSpec {
  return scene(
    [suite('idle'), runner('conflict'), assert('idle'), judge('idle'), gate('idle', 'skipped'), report('conflict')],
    patch(baseEdges(), 'e-gate-report', { state: 'conflict' }),
    [],
    callout(
      40,
      356,
      "A 'small' prompt tweak shipped on Friday.\nRefund-answer groundedness fell 18% — support noticed first.",
      'error',
    ),
  );
}

function s2(): SceneSpec {
  return scene(
    [suite('idle'), runner('idle'), assert('idle'), judge('idle'), gate('idle', 'not wired'), report()],
    [],
    [],
    callout(
      40,
      356,
      'Eyeballing five chats is not a gate.\nNo fixed dataset, no rubric, no record.',
      'warn',
    ),
  );
}

function s3(): SceneSpec {
  return scene(
    [suite('active'), runner('active'), assert('active'), judge('active'), gate('idle'), report()],
    patchMany(baseEdges(), { 'e-suite-run': { state: 'active' }, 'e-run-assert': { state: 'active' }, 'e-run-judge': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      'Golden suite: 214 pinned cases with expected fields.\nDeterministic asserts (schema, must-cite) + a rubric-graded LLM judge.',
      'info',
    ),
  );
}

function s4(): SceneSpec {
  return scene(
    [suite('hit'), runner('hit'), assert('hit'), judge('hit'), gate('conflict', 'blocked'), report()],
    patchMany(baseEdges(), { 'e-assert-gate': { state: 'active' }, 'e-judge-gate': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      'Gate math: pass rate ≥ 0.92 and zero critical regressions per slice.\nCost per run is tracked — $0.61 last night.',
      'ok',
    ),
  );
}

function s5(): SceneSpec {
  return scene(
    [suite('hit'), runner('hit'), assert('hit'), judge('hit'), gate('conflict', 'blocked'), report('conflict')],
    patchMany(baseEdges(), { 'e-assert-gate': { state: 'active' }, 'e-judge-gate': { state: 'active' }, 'e-gate-report': { state: 'conflict' } }),
    [],
    callout(
      40,
      356,
      'Gate: BLOCKED · pass_rate 0.881 < 0.92.\nThe candidate stays in staging; the receipt explains why.',
      'error',
    ),
  );
}

function s6(): SceneSpec {
  return scene(
    [suite('hit'), runner('hit'), assert('hit'), judge('hit'), gate('hit', 'released'), report('hit')],
    patchMany(baseEdges(), { 'e-gate-report': { state: 'active' }, 'e-assert-gate': { state: 'active' }, 'e-judge-gate': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      'Decision rule: no deploy without the suite,\njudges graded against rubrics, and every run leaves a receipt.',
      'ok',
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
      return s5();
    default:
      return s6();
  }
};

export const removedNodeIdsByStep: RemovedNodeIdsByStep = {};

type StepMeta = Omit<DiagramStep, 'scene'>;

const META: StepMeta[] = [
  {
    id: 'er-01',
    beat: 'problem',
    label: 'The Friday tweak',
    description:
      "A 'small' prompt tweak shipped and refund-answer groundedness fell 18%. Nobody noticed until support did.",
    codeRef: { snippetId: 'gate-yaml', highlightLines: [1, 2, 3, 4] },
    metrics: { tokensIn: 900, estCostUsd: 0.008, latencyMs: 600 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary: 'Prompt edits shift behavior on every provider update — regressions are silent without a suite.',
        sourceId: 'helm',
      },
    ],
  },
  {
    id: 'er-02',
    beat: 'problem',
    label: 'Eyeballing is not a gate',
    description:
      'Ad-hoc spot checks have no fixed dataset, no rubric, and no record — they cannot catch a regression.',
    codeRef: { snippetId: 'gate-yaml', highlightLines: [5, 6, 7] },
    metrics: { tokensIn: 400, estCostUsd: 0.002 },
  },
  {
    id: 'er-03',
    beat: 'technique',
    label: 'Suite + asserts + judge',
    description:
      'A golden suite of pinned cases runs through deterministic asserts and a rubric-graded LLM judge.',
    codeRef: { snippetId: 'gate-yaml', highlightLines: [8, 9, 10, 11, 12, 13] },
    metrics: { toolCalls: 1, tokensIn: 5200, estCostUsd: 0.014 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary: 'Fixed prompt prefixes make eval runs cheap on your own serving stack.',
        sourceId: 'vllm-prefix-caching',
      },
    ],
  },
  {
    id: 'er-04',
    beat: 'insight',
    label: 'Gate math',
    description:
      'The release gate blocks on pass-rate floors and per-slice critical regressions, with cost per run tracked.',
    codeRef: { snippetId: 'gate-yaml', highlightLines: [14, 15, 16, 17, 18] },
    metrics: { toolCalls: 2, estCostUsd: 0.031 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary: 'Run the gate as a workflow; evidence and receipts are stored per run.',
        sourceId: 'temporal-activities',
      },
    ],
  },
  {
    id: 'er-05',
    beat: 'case',
    label: 'Deploy blocked',
    description:
      'The nightly run blocks the candidate: pass rate 0.881 against the 0.92 floor, driven by a critical refund-slice regression. The deploy is denied and a receipt is stored.',
    codeRef: { snippetId: 'trace-eval', highlightLines: [5, 6, 7, 8] },
    metrics: { toolCalls: 1, tokensIn: 5200, estCostUsd: 0.031 },
  },
  {
    id: 'er-06',
    beat: 'recap',
    label: 'Eval decision rule',
    description:
      'No deploy without the suite, judges graded against rubrics, and every run leaves a receipt.',
    codeRef: { snippetId: 'gate-yaml', highlightLines: [17, 18, 19] },
    metrics: {},
  },
];

const snippets: Lesson['snippets'] = {
  'gate-yaml': {
    lang: 'yaml',
    title: 'Eval gate config',
    code: `suite:
  golden_cases: 214
  pinned_inputs: true
  slices: [refund, billing, search]
runner:
  schedule: nightly
  models: [candidate, baseline]
asserts:
  - json_schema: answer.v2
  - must_cite: retrieved_chunks
judge:
  rubric: groundedness.v4
  scale: [0, 1]
gate:
  min_pass_rate: 0.92
  block_on: [critical_regression]
report:
  receipt: true
  cost_per_run_usd: track`,
  },
  'trace-eval': {
    lang: 'text',
    title: 'Redacted eval receipt',
    code: `:: run 2026-12-29T02:14Z · candidate=prompt-v7 · baseline=prompt-v6
:: suite: 214 cases · 3 slices
:: asserts: 208/214 ✓ · 6 schema violations (refund slice)
:: judge (rubric v4): groundedness 0.881 (baseline 0.924)
:: slice refund: −0.043 → CRITICAL REGRESSION
:: gate: BLOCKED · pass_rate 0.881 < 0.92
✓ receipt stored · cost $0.61 · 41 min
→ deploy: denied (candidate stays in staging)`,
  },
};

export const lesson: Lesson = {
  id: 'eval-regression-gate',
  title: 'Eval Regression Gates',
  minutes: 6,
  difficulty: 'foundational',
  blurb: 'Golden datasets, deterministic asserts, rubric-graded judges — and the gate that blocks deploys.',
  stub: true,
  prereqs: [],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [source('helm'), source('swebench'), source('owasp-llm-top10'), source('temporal-activities'), source('vllm-prefix-caching')],
  checkpointQuestion: {
    prompt:
      'The nightly eval shows pass rate 0.881 against a 0.92 floor, driven by a critical regression in the refund slice. The deploy is…',
    options: [
      'Approved — the average is close to the floor',
      'Approved — the baseline run will catch up later',
      'Blocked until the candidate fixes the refund-slice regression' ,
      'Approved with a monitoring alert on the refund slice',
    ],
    correctIndex: 2,
    explanation:
      'A gate is a hard precondition, not an advisory signal: pass-rate floors and critical-regression blocks exist precisely to stop "close enough" deploys.',
  },
};
