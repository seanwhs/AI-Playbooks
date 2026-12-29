// Stub lesson (§7.2): model-router-cascade — "Model Cascades & Escalation".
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

function query(state?: NodeState): SceneNode {
  return node('query', 'message', 'User Request', 24, 190, 160, 64, { sublabel: 'mixed traffic', state });
}

function classifier(state?: NodeState): SceneNode {
  return node('classifier', 'router', 'Complexity Classifier', 240, 80, 190, 64, {
    sublabel: 'intent · length · risk',
    state,
  });
}

function small(state?: NodeState, sublabel?: string): SceneNode {
  return node('small', 'tool', 'Small Model', 510, 50, 190, 64, { sublabel: sublabel ?? '8B · cheap', state });
}

function frontier(state?: NodeState): SceneNode {
  return node('frontier', 'tool', 'Frontier Model', 510, 170, 190, 64, { sublabel: 'flagship tier', state });
}

function answer(state?: NodeState): SceneNode {
  return node('answer', 'message', 'Answer', 760, 110, 180, 64, { sublabel: 'routed', state });
}

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-q-class', 'query', 'classifier', 'prompt-flow'),
    edge('e-class-small', 'classifier', 'small', 'prompt-flow'),
    edge('e-class-front', 'classifier', 'frontier', 'fallback', { label: 'escalate' }),
    edge('e-small-answer', 'small', 'answer', 'prompt-flow'),
    edge('e-front-answer', 'frontier', 'answer', 'prompt-flow'),
  ];
}

function s1(): SceneSpec {
  return scene(
    [query('active'), classifier('idle'), small('idle'), frontier('active'), answer('active')],
    patchMany(baseEdges(), { 'e-q-class': { state: 'active' }, 'e-class-front': { state: 'active' }, 'e-front-answer': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      "Every request lands on the frontier model.\n85% of traffic is simple lookups — frontier rates for yes/no work.",
      'warn',
    ),
  );
}

function s2(): SceneSpec {
  return scene(
    [query('active'), classifier('conflict'), small('idle'), frontier('active'), answer('conflict')],
    patch(baseEdges(), 'e-q-class', { state: 'active' }),
    [],
    callout(
      40,
      356,
      "A one-token lookup costs the same as a reasoning task.\nAt 2M requests/day that is a $14k/mo tax for lazy routing.",
      'error',
    ),
  );
}

function s3(): SceneSpec {
  return scene(
    [query('active'), classifier('active'), small('active'), frontier('idle'), answer()],
    patchMany(baseEdges(), { 'e-q-class': { state: 'active' }, 'e-class-small': { state: 'active' }, 'e-small-answer': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      'A cheap classifier reads intent, length, and risk, then routes.\nThe small model handles the 85%.',
      'info',
    ),
  );
}

function s4(): SceneSpec {
  return scene(
    [query(), classifier('active'), small('conflict', 'conf 0.52'), frontier('active'), answer()],
    patchMany(baseEdges(), { 'e-class-small': { state: 'active' }, 'e-class-front': { state: 'active', label: 'conf < 0.60' }, 'e-front-answer': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      'Escalate on low confidence, not on failure.\nA graded handoff beats a blind retry on the big model.',
      'ok',
    ),
  );
}

function s5(): SceneSpec {
  return scene(
    [query(), classifier('hit'), small('hit'), frontier('idle'), answer('hit')],
    patchMany(baseEdges(), { 'e-class-small': { state: 'active' }, 'e-small-answer': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      'Decision rule: classify first, reserve frontier for escalation,\nand log every routing decision so evals can audit it.',
      'ok',
    ),
  );
}

function s5case(): SceneSpec {
  return scene(
    [query('active'), classifier('conflict'), small('conflict', 'conf 0.41'), frontier('idle'), answer('conflict')],
    patchMany(baseEdges(), { 'e-q-class': { state: 'active' }, 'e-class-small': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      "A high-risk refund-draft slipped to the small tier on a stale risk label.\nThe audit log caught the misroute — evals can now retrain the classifier.",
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
    id: 'rc-01',
    beat: 'problem',
    label: 'Frontier for everything',
    description:
      'Every request hits the frontier model, including the 85% that are trivial lookups. Latency and cost track the most expensive tier, not the actual task.',
    codeRef: { snippetId: 'trace-router', highlightLines: [1, 2, 3, 4, 5] },
    metrics: { tokensIn: 1200, estCostUsd: 0.018, latencyMs: 2100 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Hosted tiers price and latency differently per model; routing laziness is paid per token at flagship rates.',
        sourceId: 'anthropic-context-engineering',
      },
    ],
  },
  {
    id: 'rc-02',
    beat: 'problem',
    label: 'The cost tax',
    description:
      'A one-token lookup costs the same as a reasoning task when routed identically. At scale, lazy routing is a budget line item.',
    codeRef: { snippetId: 'trace-router', highlightLines: [5] },
    metrics: { tokensIn: 1800, estCostUsd: 0.024, latencyMs: 1800 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Serve the small tier yourself: continuous batching and paged KV memory make an 8B tier cheap per request.',
        sourceId: 'pagedattention-paper',
      },
    ],
  },
  {
    id: 'rc-03',
    beat: 'technique',
    label: 'Classify, then route',
    description:
      'A cheap classifier reads intent, length, and risk, then routes. The small model handles the simple majority.',
    codeRef: { snippetId: 'router-yaml', highlightLines: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
    metrics: { toolCalls: 1, estCostUsd: 0.002, latencyMs: 900 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary: 'Routing is a conditional edge in a graph; the decision is checkpointed state.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'rc-04',
    beat: 'insight',
    label: 'Escalate on confidence',
    description:
      'The small model self-reports low confidence (0.52 < 0.60), so the cascade escalates to the frontier tier before responding.',
    codeRef: { snippetId: 'trace-router', highlightLines: [8, 9] },
    metrics: { toolCalls: 1, estCostUsd: 0.009, latencyMs: 1600 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Keep the escalation graded: confidence thresholds from app code, frontier calls only for what they earn.',
        sourceId: 'anthropic-context-engineering',
      },
    ],
  },
  {
    id: 'rc-05',
    beat: 'case',
    label: 'Misroute caught by the audit',
    description:
      'A high-risk drafting request slipped to the small tier on a stale risk label. The route audit log caught the misroute, and evals retrain the classifier.',
    codeRef: { snippetId: 'router-yaml', highlightLines: [14, 15] },
    metrics: { toolCalls: 1, estCostUsd: 0.003, latencyMs: 300 },
  },
  {
    id: 'rc-06',
    beat: 'recap',
    label: 'Cascade decision rule',
    description:
      'Classify first, reserve the frontier for escalation, and log every routing decision so evals can audit the router.',
    codeRef: { snippetId: 'router-yaml', highlightLines: [11, 12, 13, 14, 15] },
    metrics: {},
  },
];

const snippets: Lesson['snippets'] = {
  'router-yaml': {
    lang: 'yaml',
    title: 'Cascade routing config',
    code: `routing:
  classifier:
    model: small-8b
    features: [intent, length, risk]
  tiers:
    small:
      models: [qwen3-8b]
      max_tokens: 1024
    frontier:
      models: [flagship]
  escalation:
    on: confidence_below
    threshold: 0.60
  audit:
    log_route_decisions: true`,
  },
  'trace-router': {
    lang: 'text',
    title: 'Redacted trace: cascade decisions',
    code: `→ req: "is the depot open on saturdays?"
← frontier: 2.1s · $0.0044 · conf 0.96   [frontier for a lookup]
→ req: "draft refund denial referencing warranty §4.2"
← frontier: 3.0s · $0.0062 · conf 0.95
:: daily: 85% simple · est. $41/day at frontier rates
:: classifier live: intent · length · risk → route
← small: 0.34s · $0.0002 · conf 0.93 (lookup)
:: draft conf 0.52 < 0.60 → ESCALATE frontier
← frontier: 1.9s · $0.0041 · conf 0.91
:: route log: 9 decisions · 1 escalation · $3.20/day (−22%)`,
  },
};

export const lesson: Lesson = {
  id: 'model-router-cascade',
  title: 'Model Cascades & Escalation',
  minutes: 6,
  difficulty: 'foundational',
  blurb: 'Classify, route small, escalate on confidence — keep frontier calls for what they earn.',
  stub: true,
  prereqs: [],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [
    source('anthropic-context-engineering'),
    source('pagedattention-paper'),
    source('langgraph-memory'),
  ],
  checkpointQuestion: {
    prompt:
      'Your classifier routes a drafting task to the 8B tier, which returns confidence 0.52 — below the 0.60 threshold. What does a well-designed cascade do?',
    options: [
      'Accept the answer — the small model already paid for itself',
      'Escalate to the frontier tier before responding',
      'Regenerate on the small model with the same prompt until confidence rises',
      'Drop the request and return a 204',
    ],
    correctIndex: 1,
    explanation:
      'Cascades escalate on graded low confidence, not on failure. Regenerating on the same tier reproduces the same weakness.',
  },
};
