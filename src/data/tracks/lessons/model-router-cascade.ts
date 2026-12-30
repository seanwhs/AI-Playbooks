// Exemplar lesson: model-router-cascade — "Model Cascades & Escalation".
// Deterministic scene builder (§4.3): pure function of stepIndex.

import { edge, node, patchMany, scene, callout, tok } from '../../scenes/common';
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

// ---------- node factories (fresh objects every call) ----------

function query(state?: NodeState): SceneNode {
  return node('query', 'message', 'User Request', 24, 190, 160, 64, { sublabel: 'mixed traffic', state });
}

function classifier(state?: NodeState, sublabel?: string): SceneNode {
  return node('classifier', 'router', 'Complexity Classifier', 240, 80, 190, 64, {
    sublabel: sublabel ?? 'intent · length · risk',
    state,
  });
}

function small(state?: NodeState, sublabel?: string): SceneNode {
  return node('small', 'tool', 'Small Model', 510, 50, 190, 64, {
    sublabel: sublabel ?? '8B · cheap',
    state,
  });
}

function frontier(state?: NodeState, sublabel?: string): SceneNode {
  return node('frontier', 'tool', 'Frontier Model', 510, 170, 190, 64, {
    sublabel: sublabel ?? 'flagship tier',
    state,
  });
}

function answer(state?: NodeState, sublabel?: string): SceneNode {
  return node('answer', 'message', 'Answer', 760, 110, 180, 64, {
    sublabel: sublabel ?? 'routed',
    state,
  });
}

function shadow(state?: NodeState, sublabel?: string): SceneNode {
  return node('shadow', 'checkpoint', 'Shadow Router', 240, 284, 190, 56, {
    sublabel: sublabel ?? 'zero-impact probe',
    state,
  });
}

function alt(state?: NodeState, sublabel?: string): SceneNode {
  return node('alt', 'tool', 'Backup Provider', 510, 284, 190, 56, {
    sublabel: sublabel ?? 'pool-b sibling',
    state,
  });
}

function ledger(state?: NodeState, sublabel?: string): SceneNode {
  return node('ledger', 'cache', 'Route Ledger', 760, 284, 180, 56, {
    sublabel: sublabel ?? 'decision receipts',
    state,
  });
}

// ---------- edges ----------

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-q-class', 'query', 'classifier', 'prompt-flow'),
    edge('e-class-small', 'classifier', 'small', 'prompt-flow'),
    edge('e-class-front', 'classifier', 'frontier', 'fallback', { label: 'escalate' }),
    edge('e-small-answer', 'small', 'answer', 'prompt-flow'),
    edge('e-front-answer', 'frontier', 'answer', 'prompt-flow'),
    edge('e-class-shadow', 'classifier', 'shadow', 'checkpoint', { label: 'shadow log' }),
    edge('e-class-ledger', 'classifier', 'ledger', 'citation', { label: 'receipt' }),
    edge('e-small-alt', 'small', 'alt', 'fallback', { label: '429 spill' }),
    edge('e-alt-answer', 'alt', 'answer', 'prompt-flow', { label: 'sibling' }),
  ];
}

// ---------- per-step scenes ----------

function s1(): SceneSpec {
  return scene(
    [query('active'), classifier('idle'), small('idle'), frontier('active'), answer('active'), shadow('idle'), alt('idle'), ledger('idle')],
    patchMany(baseEdges(), { 'e-q-class': { state: 'active' }, 'e-class-front': { state: 'active' }, 'e-front-answer': { state: 'active' } }),
    [tok('t-req1', 'req #1', 208, 210, 'query', 'moving')],
    callout(
      40,
      356,
      'Every request lands on the frontier model.\n85% of traffic is simple lookups.\nNo router, no receipts — frontier rates for yes/no work.',
      'warn',
    ),
  );
}

function s2(): SceneSpec {
  return scene(
    [query('active'), classifier('conflict'), small('idle'), frontier('active'), answer('conflict'), shadow('idle'), alt('idle'), ledger('conflict', 'no policy · $14k/mo')],
    patchMany(baseEdges(), { 'e-q-class': { state: 'active' }, 'e-class-ledger': { state: 'conflict' } }),
    [tok('t-invoice', '$14k/mo', 850, 264, 'flush', 'moving')],
    callout(
      40,
      356,
      'A one-token lookup costs the same as a reasoning task.\nAt 2M requests/day that is a $14k/mo tax.\nLazy routing is a budget line item.',
      'error',
    ),
  );
}

function s3(): SceneSpec {
  return scene(
    [query('active'), classifier('active'), small('active'), frontier('idle'), answer(), shadow('idle'), alt('idle'), ledger('active')],
    patchMany(baseEdges(), { 'e-q-class': { state: 'active' }, 'e-class-small': { state: 'active' }, 'e-small-answer': { state: 'active' } }),
    [tok('t-probe', 'intent·risk', 460, 96, 'query', 'moving')],
    callout(
      40,
      356,
      'A cheap classifier reads intent, length, and risk, then routes.\nThe small model handles the simple majority.\nThe frontier tier waits for what it earns.',
      'info',
    ),
  );
}

function s4(): SceneSpec {
  return scene(
    [query('active'), classifier('active'), small('idle'), frontier('active'), answer('active'), shadow('active', 'logged, not enforced'), alt('idle'), ledger('active', 'shadow receipts')],
    patchMany(baseEdges(), { 'e-q-class': { state: 'active' }, 'e-class-shadow': { state: 'active' }, 'e-class-ledger': { state: 'active' } }),
    [tok('t-shadow', 'would-route', 335, 246, 'read', 'moving')],
    callout(
      40,
      356,
      'Ship the router dark: log hypothetical routes only.\nProduction behavior is untouched — zero impact.\nThe log becomes tomorrow’s label set.',
      'info',
    ),
  );
}

function s5(): SceneSpec {
  return scene(
    [query(), classifier('active', 'sweeping 0.40→0.80'), small('active', 'conf band ≥ 0.60'), frontier('idle'), answer(), shadow('hit', 'scored on eval slice'), alt('idle'), ledger('active', 'cost/quality curve')],
    patchMany(baseEdges(), { 'e-class-shadow': { state: 'active' }, 'e-class-ledger': { state: 'active' }, 'e-class-small': { state: 'active' } }),
    [tok('t-band', 'knee @ 0.60', 640, 300, 'read', 'moving')],
    callout(
      40,
      356,
      'Thresholds come from eval sweeps, not round numbers.\nPlot cost against quality on the held-out slice.\nShip the knee — quality floor first, then price.',
      'info',
    ),
  );
}

function s6(): SceneSpec {
  return scene(
    [query(), classifier('active'), small('conflict', 'conf 0.52'), frontier('active'), answer(), shadow('idle'), alt('idle'), ledger('active')],
    patchMany(baseEdges(), { 'e-class-small': { state: 'active' }, 'e-class-front': { state: 'active', label: 'conf < 0.60' }, 'e-front-answer': { state: 'active' } }),
    [tok('t-esc', 'escalate', 605, 128, 'query', 'moving')],
    callout(
      40,
      356,
      'Escalate on low confidence, not on failure.\nA graded handoff beats a blind retry on the big model.\nThe frontier call now pays only for what it earned.',
      'ok',
    ),
  );
}

function s7(): SceneSpec {
  return scene(
    [query('active'), classifier('active'), small('conflict', '429 burst · pool-a'), frontier('idle'), answer('active'), shadow('idle'), alt('active', 'pool-b accepting'), ledger('active')],
    patchMany(baseEdges(), { 'e-class-small': { state: 'conflict' }, 'e-small-alt': { state: 'active', label: 'failover' }, 'e-alt-answer': { state: 'active' } }),
    [tok('t-spill', 'spill → b', 706, 300, 'query', 'moving')],
    callout(
      40,
      356,
      'One vendor’s burst limit becomes a fleet-wide 429 cascade.\nTwo providers per tier: spill to the sibling.\nRoute diversity buys availability, not just price.',
      'warn',
    ),
  );
}

function s8(): SceneSpec {
  return scene(
    [query('active'), classifier('conflict', 'stale risk label'), small('conflict', 'conf 0.41'), frontier('idle'), answer('conflict'), shadow('idle'), alt('idle'), ledger('conflict', 'misroute #1 flagged')],
    patchMany(baseEdges(), { 'e-q-class': { state: 'active' }, 'e-class-small': { state: 'active' }, 'e-class-ledger': { state: 'active' } }),
    [tok('t-mis', 'draft ✗', 208, 210, 'query', 'blocked')],
    callout(
      40,
      356,
      'A high-risk refund-draft slipped to the small tier.\nThe audit log caught the misroute on review.\nEvals now retrain the classifier on it.',
      'error',
    ),
  );
}

function s9(): SceneSpec {
  return scene(
    [query(), classifier('conflict', 'drift vs flagship v4'), small('idle'), frontier('active', 'v4 · new baseline'), answer(), shadow('active', 're-scoring mix'), alt('idle'), ledger('active', 'cluster: under-routed')],
    patchMany(baseEdges(), { 'e-class-front': { state: 'active' }, 'e-front-answer': { state: 'active' }, 'e-class-shadow': { state: 'active' }, 'e-class-ledger': { state: 'active' } }),
    [tok('t-drift', 'retrain?', 335, 250, 'query', 'waiting')],
    callout(
      40,
      356,
      'Flagship v4 replaced v3 — the gap vs. the 8B moved.\nWeekly audits cluster misroutes on the new mix.\nThe retrain trigger fires before users feel the drift.',
      'warn',
    ),
  );
}

function s10(): SceneSpec {
  return scene(
    [query('active'), classifier('hit'), small('hit', '85% served'), frontier('idle', '15% earned'), answer('hit'), shadow('idle'), alt('hit', 'absorbed 2 bursts'), ledger('hit', '−52% spend · wk 6')],
    patchMany(baseEdges(), { 'e-class-small': { state: 'active' }, 'e-small-answer': { state: 'active' }, 'e-class-ledger': { state: 'active' } }),
    [tok('t-r', 'receipt ✓', 850, 264, 'read', 'done')],
    callout(
      40,
      356,
      'Receipts dashboard, week 6: −52% spend vs frontier-only.\nQuality held — the eval slice scores flat within noise.\nSame answers, half the bill, every line auditable.',
      'ok',
    ),
  );
}

function s11(): SceneSpec {
  return scene(
    [query(), classifier('hit'), small('hit'), frontier('idle'), answer('hit'), shadow('idle'), alt('idle'), ledger('hit')],
    patchMany(baseEdges(), { 'e-class-small': { state: 'active' }, 'e-small-answer': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      'Rule: classify first, escalate on calibrated confidence.\nTwo providers per tier; receipts for every decision.\nThe frontier tier is a budget you spend on purpose.',
      'ok',
    ),
  );
}

function s12(): SceneSpec {
  return s11();
}

// ---------- builder exports (§4.3, §9.3) ----------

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
    case 5:
      return s6();
    case 6:
      return s7();
    case 7:
      return s8();
    case 8:
      return s9();
    case 9:
      return s10();
    case 10:
      return s11();
    default:
      return s12();
  }
};

export const removedNodeIdsByStep: RemovedNodeIdsByStep = {};

// ---------- step metadata ----------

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
          '\u201cRouting\u201d is a standard workflow pattern: a classifier prompt picks the specialist. Skipping it pays flagship rates for yes/no work.',
        sourceId: 'anthropic-building-agents',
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
          'Self-hosting the small tier makes the price gap real: continuous batching plus paged KV memory drives an 8B deployment’s per-request cost far below a flagship call.',
        sourceId: 'pagedattention-paper',
      },
      {
        runtime: 'open-weights',
        summary:
          'The vLLM announcement reports serving costs dropping several-fold against naive batching — the economics that make a cheap tier worth routing to.',
        sourceId: 'vllm-mp',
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
    beat: 'technique',
    label: 'Shadow mode first',
    description:
      'Run the classifier in shadow mode: log the hypothetical route for every live request and enforce nothing. Production keeps its current behavior while the log accumulates real routing labels.',
    codeRef: { snippetId: 'route-receipt', highlightLines: [6] },
    metrics: {},
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Learned routers score prompts offline against a reference policy — shadow logging is exactly that scoring pass, with zero traffic impact and a free preference dataset.',
        sourceId: 'routellm',
      },
    ],
  },
  {
    id: 'rc-05',
    beat: 'technique',
    label: 'Calibrate the threshold',
    description:
      'Sweep the escalation threshold over a held-out eval slice and plot cost against quality. Ship the knee of the curve subject to a task-success floor, not a rounded guess.',
    codeRef: { snippetId: 'router-yaml', highlightLines: [11, 12, 13] },
    metrics: {},
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Router papers sweep the decision threshold after training, tracing uplift and cost curves per model pair — the same procedure sets a hosted cascade’s 0.60.',
        sourceId: 'routellm',
      },
    ],
  },
  {
    id: 'rc-06',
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
    id: 'rc-07',
    beat: 'insight',
    label: 'Rate limits need route diversity',
    description:
      'A provider burst limit turns the cheap tier into a 429 cascade. Two providers per tier let the router spill to a sibling instead of falling through to the frontier bill it just dodged.',
    codeRef: { snippetId: 'provider-pools', highlightLines: [1, 2, 3, 4, 5] },
    metrics: { retries: 1, estCostUsd: 0.001, latencyMs: 650 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'SGLang’s data router balances load across interchangeable workers using cache-aware routing — the same diversity logic applies across vendors per tier.',
        sourceId: 'sglang',
      },
    ],
  },
  {
    id: 'rc-08',
    beat: 'case',
    label: 'Misroute caught by the audit',
    description:
      'A high-risk drafting request slipped to the small tier on a stale risk label. The route audit log caught the misroute, and evals retrain the classifier.',
    codeRef: { snippetId: 'router-yaml', highlightLines: [14, 15] },
    metrics: { toolCalls: 1, estCostUsd: 0.003, latencyMs: 300 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Because every decision is checkpointed as state, the audit query runs after the fact without instrumenting the hot path.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'rc-09',
    beat: 'case',
    label: 'Upgrades stale the classifier',
    description:
      'A frontier version bump re-baselines where the small tier stops earning. The weekly audit clusters the new misroutes, and the misroutes-per-1k trigger queues a classifier retrain before users feel the drift.',
    codeRef: { snippetId: 'provider-pools', highlightLines: [11, 12, 13] },
    metrics: { toolCalls: 1, retries: 1, estCostUsd: 0.002, latencyMs: 400 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Hosted flagship swaps change the frontier-vs-cheap gap silently; re-evaluating the routing policy on a cadence is the cheap fix.',
        sourceId: 'anthropic-building-agents',
      },
      {
        runtime: 'open-weights',
        summary:
          'Routers are trained artifacts: refresh the preference/misroute dataset on a schedule and retrain, rather than hand-editing thresholds forever.',
        sourceId: 'routellm',
      },
    ],
  },
  {
    id: 'rc-10',
    beat: 'recap',
    label: 'Receipts: −52% spend',
    description:
      'The receipts ledger aggregates every decision, its cost, and its outcome; the week-6 dashboard shows spend down 52% against the frontier-only baseline — every negative delta matches the saved small-tier calls.',
    codeRef: { snippetId: 'route-receipt', highlightLines: [7, 8, 10] },
    metrics: { estCostUsd: -0.021, tokensIn: -1450, latencyMs: -1700 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Simple, observable, evaluable: the receipts dashboard is the loop that keeps a cascade honest across tiers and vendors.',
        sourceId: 'anthropic-building-agents',
      },
    ],
  },
  {
    id: 'rc-11',
    beat: 'recap',
    label: 'Cascade decision rule',
    description:
      'Classify first, reserve the frontier for escalation, and log every routing decision so evals can audit the router.',
    codeRef: { snippetId: 'router-yaml', highlightLines: [11, 12, 13, 14, 15] },
    metrics: {},
  },
  {
    id: 'rc-12',
    beat: 'recap',
    label: 'Cascade checklist',
    description:
      'Operating checklist: shadow before cutover, thresholds from eval curves, two providers per tier, weekly receipt reviews, and a retrain trigger that fires on clustered misroutes.',
    codeRef: { snippetId: 'trace-router', highlightLines: [6, 7, 10] },
    metrics: {},
  },
];

// ---------- snippets ----------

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
  'route-receipt': {
    lang: 'json',
    title: 'Route receipt (shadow fields included)',
    code: `{
  "request_id": "rq_8f2c1",
  "tier": "small",
  "provider": "pool-a",
  "confidence": 0.93,
  "shadow_route": { "tier": "small", "agrees": true },
  "escalated": false,
  "cost_usd": 0.0002,
  "latency_ms": 340,
  "receipt": "lookup — 5% of frontier cost"
}`,
  },
  'provider-pools': {
    lang: 'yaml',
    title: 'Provider pools & router ops',
    code: `provider_pools:
  small:
    providers: [pool-a, pool-b]
    rpm_per_provider: 600
    failover: next_provider_in_tier
  frontier:
    providers: [vendor-x, vendor-y]
    rpm_per_provider: 300
router_ops:
  shadow_mode_first: true
  audit_cadence: weekly
  retrain_trigger:
    misroutes_per_1k: 6`,
  },
};

// ---------- lesson export ----------

export const lesson: Lesson = {
  id: 'model-router-cascade',
  title: 'Model Cascades & Escalation',
  minutes: 11,
  difficulty: 'intermediate',
  blurb: 'Classify, route small, escalate on confidence — keep frontier calls for what they earn.',
  prereqs: [],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [
    source('anthropic-building-agents'),
    source('anthropic-context-engineering'),
    source('routellm'),
    source('pagedattention-paper'),
    source('vllm-mp'),
    source('sglang'),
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
