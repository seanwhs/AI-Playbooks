// Lesson: graceful-degradation — "Graceful Degradation & Fallback Ladders".
// Deterministic scene builder (§4.3): pure function of stepIndex.

import { callout, cell, edge, node, patch, patchMany, scene, tok } from '../../scenes/common';
import { source } from '../../sources';
import type {
  DiagramStep,
  Lesson,
  NodeState,
  RemovedNodeIdsByStep,
  SceneBuilder,
  SceneCell,
  SceneNode,
  SceneSpec,
} from '../../types';

// ---------- node factories (fresh objects every call) ----------

function req(sublabel: string, state?: NodeState, cells?: SceneCell[]): SceneNode {
  return node('req', 'message', 'User Request', 28, 152, 170, 144, { sublabel, state, cells });
}

function rt(sublabel: string, state?: NodeState, cells?: SceneCell[]): SceneNode {
  return node('rt', 'router', 'Degradation Router', 242, 152, 190, 172, { sublabel, state, cells });
}

function cache(sublabel: string, state?: NodeState, cells?: SceneCell[]): SceneNode {
  return node('cache', 'cache', 'Semantic Cache', 476, 24, 200, 144, { sublabel, state, cells });
}

function alt(sublabel: string, state?: NodeState, cells?: SceneCell[]): SceneNode {
  return node('alt', 'tool', 'Fallback Tier', 476, 192, 200, 144, { sublabel, state, cells });
}

function tpl(sublabel: string, state?: NodeState, cells?: SceneCell[]): SceneNode {
  return node('tpl', 'tool', 'Safe Template', 720, 24, 180, 144, { sublabel, state, cells });
}

function hand(sublabel: string, state?: NodeState, cells?: SceneCell[]): SceneNode {
  return node('hand', 'checkpoint', 'Human Handoff', 720, 192, 180, 144, { sublabel, state, cells });
}

function lat(sublabel: string, state?: NodeState, cells?: SceneCell[]): SceneNode {
  return node('lat', 'cache', 'Deadline Budget', 242, 24, 190, 96, { sublabel, state, cells });
}

const c = (key: string, val: string, state?: NodeState): SceneCell => cell(key, val, state);

// ---------- edges ----------

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-req-rt', 'req', 'rt', 'prompt-flow', { label: 'intent' }),
    edge('e-lat-rt', 'lat', 'rt', 'checkpoint', { label: 'budget 9s' }),
    edge('e-rt-cache', 'rt', 'cache', 'retrieval', { label: 'rung 2' }),
    edge('e-rt-alt', 'rt', 'alt', 'fallback', { label: 'rung 3' }),
    edge('e-rt-tpl', 'rt', 'tpl', 'fallback', { label: 'rung 4' }),
    edge('e-rt-hand', 'rt', 'hand', 'checkpoint', { label: 'rung 5' }),
  ];
}

// ---------- per-step scenes ----------

function s1(): SceneSpec {
  const nodes = [
    req('1,240 open requests', 'active', [c('intent', 'return_policy · refund_status')]),
    rt('no ladder configured', 'conflict', [
      c('r1', 'rung 1 primary: DOWN', 'conflict'),
      c('r2', 'rung 2–5: not defined', 'dead'),
      c('policy', 'single vendor, single path', 'conflict'),
    ]),
    cache('cold · never wired', 'idle', [c('size', '0 entries')]),
    alt('not reachable from this router', 'idle'),
    tpl('no template registered', 'idle'),
    hand('queue exists, nobody routes to it', 'idle'),
    lat('unset', 'idle', [c('cfg', 'per-request: none', 'conflict')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-req-rt': { state: 'conflict' },
    'e-rt-cache': { state: 'idle', label: 'unused' },
    'e-rt-alt': { state: 'idle', label: 'unused' },
    'e-rt-tpl': { state: 'idle', label: 'unused' },
    'e-rt-hand': { state: 'idle', label: 'unused' },
  });
  return scene(
    nodes,
    edges,
    [
      tok('t-503', '503 vendor_unavailable', 452, 130, 'flush', 'blocked'),
      tok('t-hang', 'spinner 6.0s', 120, 120, 'query', 'waiting'),
    ],
    callout(
      40,
      356,
      'Frontier vendor outage: 503s and hung sockets.\nThere is exactly one path for a request, and it is down.\nImpact: 100% of traffic, 0% of alternatives.',
      'error',
    ),
  );
}

function s2(): SceneSpec {
  const nodes = [
    req('retries multiply the queue', 'conflict', [
      c('same', 'same request ×5'),
      c('ux', 'abandoned at 41s', 'conflict'),
    ]),
    rt('retry storm on a degraded vendor', 'conflict', [
      c('r1', 'rung 1 primary: 100% 5xx', 'conflict'),
      c('r1b', 'attempts: 22 / 60s', 'conflict'),
      c('r2', 'no rung to fall to', 'dead'),
      c('cost', 'billing on input tokens you resend', 'conflict'),
    ]),
    cache('ttl expired · not refreshed', 'dead', [c('age', 'stale 72min', 'dead')]),
    alt('offline for maintenance', 'dead'),
    tpl('no template registered', 'dead'),
    hand('not routed', 'idle'),
    lat('unset', 'idle', [c('cfg', 'no deadline → 6s client timeout', 'conflict')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-req-rt': { state: 'conflict', label: 'identical retry' },
    'e-lat-rt': { state: 'dashed', label: 'unused' },
  });
  return scene(
    nodes,
    edges,
    [
      tok('t-retry', 'retry 2/5', 300, 116, 'tool-req', 'blocked'),
      tok('t-retry2', 'retry 3/5', 430, 150, 'tool-req', 'blocked'),
    ],
    callout(
      40,
      356,
      'Unmodified retries storm a service that is already down.\nThey buy nothing: same payload, same 503, new bill.\nA degraded vendor plus a retry loop is a paid outage.',
      'error',
    ),
  );
}

function s3(): SceneSpec {
  const nodes = [
    req('"what is the return window?"', 'active', [c('norm', 'intent key · normalized')]),
    rt('ladder engaged · rung 2', 'active', [
      c('r1', 'rung 1 primary: DOWN', 'conflict'),
      c('r2', 'rung 2 cache: HIT 0.958', 'hit'),
      c('rule', 'answer from cache, disclose source', 'locked'),
    ]),
    cache('3 hits · 236ms p50', 'hit', [
      c('h1', 'return_policy → v2 snapshot', 'hit'),
      c('sim', 'min_similarity 0.93'),
    ]),
    alt('not needed for this intent', 'idle'),
    tpl('held', 'idle'),
    hand('held', 'idle'),
    lat('remaining 8.9s', 'active', [c('left', 'spent 0.1s of 9s', 'hit')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-req-rt': { state: 'active' },
    'e-lat-rt': { state: 'active' },
    'e-rt-cache': { state: 'active', label: 'hit' },
    'e-rt-alt': { state: 'idle' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-cached', 'cached answer', 452, 96, 'read', 'done')],
    callout(
      40,
      356,
      'Rung 1 is the cache you already have: repeated intents\nare answered without a model call, so no output tokens\nare billed and no upstream capacity is asked for.',
      'ok',
    ),
  );
}

function s4(): SceneSpec {
  const nodes = [
    req('"summarize my last 3 tickets"', 'active'),
    rt('ladder rung 3 · constrained', 'active', [
      c('r2', 'rung 2 cache: MISS', 'spill'),
      c('r3', 'rung 3 small tier: OK', 'active'),
      c('policy', 'tools disabled · temp 0.2', 'locked'),
      c('gate', 'no write intents on this rung', 'locked'),
    ]),
    cache('miss · sim 0.81 < 0.93', 'spill', [c('near', 'near-miss logged', 'spill')]),
    alt('self-hosted 8B · 1.4s p95', 'active', [
      c('cap', 'capacity I own, not I rent', 'hit'),
      c('out', 'max_tokens 220'),
    ]),
    tpl('held', 'idle'),
    hand('held', 'idle'),
    lat('remaining 6.9s', 'active', [c('left', 'tier-2 budget 2.5s', 'active')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-req-rt': { state: 'active' },
    'e-rt-cache': { state: 'conflict', label: 'miss' },
    'e-rt-alt': { state: 'active', label: 'route tier-2' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-tier2', 'constrained request', 452, 236, 'tool-req', 'moving')],
    callout(
      40,
      356,
      'A cheaper tier, with policy bolted on: no tools,\nlow temperature, short output, read-only intents.\nDegraded quality is acceptable; degraded agency is not.',
      'info',
    ),
  );
}

function s5(): SceneSpec {
  const nodes = [
    req('answer must be honest, not empty', 'active', [
      c('shape', 'partial answer + what failed'),
    ]),
    rt('budget prunes the ladder', 'active', [
      c('left', 'remaining 1.2s → prune rungs 2–3', 'locked'),
      c('r4', 'rung 4 template: SERVED', 'hit'),
      c('r5', 'rung 5 handoff: OPENED', 'active'),
      c('never', 'never an empty reply', 'locked'),
    ]),
    cache('skipped by budget', 'idle', [c('why', '1.2s < lookup+write', 'locked')]),
    alt('skipped by budget', 'idle'),
    tpl('degraded_no_action v3', 'active', [
      c('txt', '"could not complete X, here is what is confirmed"'),
      c('no', 'no invented facts', 'locked'),
    ]),
    hand('t2-8841 queued · trace attached', 'active', [
      c('ctx', 'attempted rungs attached'),
      c('sla', 'respond within 4h', 'hit'),
    ]),
    lat('9,000ms total budget', 'active', [c('rule', 'skip rung when remaining < 1.2s', 'locked')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-lat-rt': { state: 'active', label: 'remaining 1.2s' },
    'e-rt-cache': { state: 'dashed', label: 'pruned' },
    'e-rt-alt': { state: 'dashed', label: 'pruned' },
    'e-rt-tpl': { state: 'active', label: 'serve' },
    'e-rt-hand': { state: 'active', label: 'open ticket' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-tpl', 'template render', 620, 60, 'write', 'moving')],
    callout(
      40,
      356,
      'One deadline per request prunes the ladder before the\nuser gives up: template now, ticket open, no false claim.\nCanned honesty beats a spinner.',
      'ok',
    ),
  );
}

function s6(): SceneSpec {
  const nodes = [
    req('sees a badge, not a shrug', 'active', [c('badge', '"as of 08:59 · policy v2"')]),
    rt('disclosure is part of the rung', 'active', [
      c('flag', 'answered_degraded=true', 'mutated'),
      c('label', 'freshness stamp required', 'locked'),
      c('actions', 'actions_disabled=true', 'locked'),
    ]),
    cache('snapshot · labeled', 'hit', [
      c('as', 'as_of 08:59 · policy_v2', 'mutated'),
      c('diff', 'promo window may differ', 'conflict'),
      c('rule', 'quote the snapshot, never invent', 'locked'),
    ]),
    alt('warm', 'idle'),
    tpl('held', 'idle'),
    hand('escalation offered', 'active', [c('cta', '"want a human?" one tap', 'hit')]),
    lat('remaining 8.2s', 'hit'),
  ];
  const edges = patch(baseEdges(), 'e-rt-hand', { state: 'dashed', label: 'offer' });
  return scene(
    nodes,
    edges,
    [tok('t-stamp', 'stale + labeled', 452, 96, 'read', 'done')],
    callout(
      40,
      356,
      'Stale but labeled beats absent: show the timestamp,\nthe policy version and the thing that may differ.\nA degraded answer may never claim a new action.',
      'warn',
      ),
  );
}

function s7(): SceneSpec {
  const nodes = [
    req('intent = refund_status (high risk)', 'locked', [
      c('risk', 'moves money · needs live state', 'conflict'),
      c('class', 'high_risk_intents', 'locked'),
    ]),
    rt('degraded rungs skipped by policy', 'locked', [
      c('r2', 'rung 2 cache: BLOCKED', 'locked'),
      c('r3', 'rung 3 tier-2: BLOCKED', 'locked'),
      c('r4', 'rung 4 template: BLOCKED', 'locked'),
      c('r5', 'rung 5 handoff: ONLY PATH', 'active'),
    ]),
    cache('high-risk intents never cached', 'locked', [
      c('pii', 'PII never cached', 'locked'),
      c('rule', 'no refund amounts stored', 'locked'),
    ]),
    alt('no write tools on this tier', 'dead', [c('why', 'least agency while degraded', 'dead')]),
    tpl('refuses to guess amounts', 'locked', [c('out', '"live check needed"')]),
    hand('refund_status → tier-2 human', 'active', [
      c('ctx', 'live system check required'),
      c('age', 'queue 3m · SLA visible', 'hit'),
    ]),
    lat('remaining 8.7s', 'active', [c('left', 'budget irrelevant: hand off', 'locked')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-rt-cache': { state: 'dashed', label: 'blocked' },
    'e-rt-alt': { state: 'dashed', label: 'blocked' },
    'e-rt-tpl': { state: 'dashed', label: 'blocked' },
    'e-rt-hand': { state: 'active', label: 'route' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-hand', 'handoff payload', 620, 236, 'write', 'moving')],
    callout(
      40,
      356,
      'High-risk intents skip the degraded path entirely.\nA cached refund figure is a confident lie, timestamped.\nHand off, and say why.',
      'warn',
    ),
  );
}

function s8(): SceneSpec {
  const nodes = [
    req('two failures in one window', 'conflict', [c('share', 'traffic without a cache answer', 'conflict')]),
    rt('primary and cache both down', 'conflict', [
      c('r1', 'rung 1 primary: DOWN', 'conflict'),
      c('r2', 'rung 2 cache: EVICTED', 'spill'),
      c('r4', 'rung 4 + 5 still work', 'active'),
    ]),
    cache('eviction storm · spill', 'spill', [
      c('cause', 'TTL wave + shard failover', 'spill'),
      c('write', 'writes dropped, reads empty', 'dead'),
    ]),
    alt('shed to protect its own queue', 'spill', [
      c('cap', 'in-flight 24 → shed', 'spill'),
    ]),
    tpl('serving 61% of traffic', 'active', [
      c('txt', 'safe template · no action claimed', 'hit'),
      c('links', 'help-centre deep links offered'),
    ]),
    hand('green count visible', 'hit', [
      c('sla', '312 answered · 41 queued', 'hit'),
      c('board', 'degraded badge on every one', 'mutated'),
    ]),
    lat('remaining 0.9s', 'active', [c('rule', 'pruned rungs 2–3', 'locked')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-rt-cache': { state: 'conflict', label: 'spill' },
    'e-rt-alt': { state: 'conflict', label: 'shed' },
    'e-rt-tpl': { state: 'active', label: 'carry traffic' },
    'e-rt-hand': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [
      tok('t-tpl2', 'template ×61%', 620, 44, 'write', 'moving'),
      tok('t-tk', 'ticket t2-8841', 620, 260, 'write', 'done'),
    ],
    callout(
      40,
      356,
      'Primary and cache fail together — the ladder must still\nhave a floor: template plus human handoff keeps the\nSLA counter green instead of a wall of 500s.',
      'warn',
    ),
  );
}

function s9(): SceneSpec {
  const nodes = [
    req('canary bucket: 5% of traffic', 'active', [c('split', '95% still on the ladder')]),
    rt('canary routing · ladder stays warm', 'active', [
      c('r1', 'rung 1 primary: canary 5%', 'active'),
      c('r2', 'rung 2 cache: warming', 'mutated'),
      c('rule', 'ladder never goes cold', 'locked'),
      c('abort', 'rollback if errors > 2%', 'locked'),
    ]),
    cache('refilling · labeled entries', 'mutated', [
      c('fill', 'hit rate 12% → 78%', 'mutated'),
      c('guard', 'no unverified entries', 'locked'),
    ]),
    alt('warm standby · 0 traffic debt', 'hit', [
      c('why', 'keeps weights + pool ready', 'hit'),
      c('relink', 'still reachable in 300ms', 'hit'),
    ]),
    tpl('on standby, not deleted', 'idle'),
    hand('drained · 41 → 6 open', 'hit', [c('sla', 'all answered inside SLA', 'hit')]),
    lat('remaining 4.1s on canary', 'active', [c('proof', 'canary uses real budgets', 'active')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-rt-alt': { state: 'dashed', label: 'warm' },
    'e-rt-tpl': { state: 'dashed', label: 'standby' },
    'e-rt-cache': { state: 'active', label: 'refill' },
    'e-rt-hand': { state: 'idle', label: 'draining' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-canary', '5% canary', 300, 116, 'query', 'moving')],
    callout(
      40,
      356,
      'Recovery is gradual: 5% canary, a 600s window, rollback,\nauto-rollback at 2% errors — and the ladder stays warm\nso a second outage finds a path, not a cold start.',
      'ok',
    ),
  );
}

function s10(): SceneSpec {
  const nodes = [
    req('every request carries a class', 'active', [c('tag', 'risk + priority on the envelope', 'locked')]),
    rt('ladder is declarative config', 'hit', [
      c('r1', 'primary: timeout 4s · retries 1', 'locked'),
      c('r2', 'cache: sim 0.93 · age 1h · label', 'locked'),
      c('r3', 'tier-2: tools disabled', 'locked'),
      c('r5', 'handoff: attach trace', 'locked'),
    ]),
    cache('policy enforced in code', 'hit', [
      c('pii', 'PII never cached', 'locked'),
      c('fresh', 'require_freshness_label true', 'locked'),
    ]),
    alt('owned capacity', 'hit'),
    tpl('versioned templates', 'hit', [c('rev', 'degraded_no_action v3', 'active')]),
    hand('handoff is a rung, not a failure', 'hit'),
    lat('budget + prune threshold', 'hit', [c('rule', 'skip rung if remaining < 1.2s', 'locked')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-req-rt': { state: 'active' },
    'e-lat-rt': { state: 'active' },
    'e-rt-cache': { state: 'active' },
    'e-rt-alt': { state: 'active' },
    'e-rt-tpl': { state: 'active' },
    'e-rt-hand': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-yaml', 'ship ladder.yaml', 452, 336, 'write', 'moving')],
    callout(
      40,
      356,
      'The ladder is one file: deadline, rungs, thresholds,\ndisclosure rules, high-risk exclusions, canary policy.\nFallbacks in someone\'s head do not survive 3am.',
      'info',
    ),
  );
}

function s11(): SceneSpec {
  const nodes = [
    req('drill traffic is real traffic shape', 'hit', [c('case', 'outage replay from last quarter')]),
    rt('game day: 4 rungs exercised', 'hit', [
      c('d1', 'kill primary → cache answers', 'hit'),
      c('d2', 'kill cache → tier-2 answers', 'hit'),
      c('d3', 'kill both → template + ticket', 'hit'),
      c('d4', 'restore → canary 5%', 'hit'),
    ]),
    cache('verified labels in drill', 'hit', [c('audit', '0 unlabeled stale answers', 'hit')]),
    alt('proven capacity under load', 'hit'),
    tpl('wording signed off by support', 'hit'),
    hand('queue drained in 18m', 'hit', [c('metric', 'green count stayed green', 'hit')]),
    lat('budgets held under load', 'hit', [c('max', 'p99 8.4s < 9s budget', 'hit')]),
  ];
  const edges = patch(baseEdges(), 'e-rt-hand', { state: 'active', label: 'drill rung 5' });
  return scene(
    nodes,
    edges,
    [tok('t-drill', 'quarterly drill', 620, 336, 'read', 'done')],
    callout(
      40,
      356,
      'Fallback is a muscle: schedule the outage, watch the\nladder walk itself down and count what users actually saw.\nUntested degradation is just a hypothesis about failure.',
      'ok',
    ),
  );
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
      return s11();
  }
};

export const removedNodeIdsByStep: RemovedNodeIdsByStep = {};

// ---------- step metadata ----------

type StepMeta = Omit<DiagramStep, 'scene'>;

const META: StepMeta[] = [
  {
    id: 'gdl-01',
    beat: 'problem',
    label: 'One path, and it is down',
    description:
      'A frontier vendor degrades: every request either 500s or hangs until the client gives up. There is no fallback route, so user impact is total even though the feature had four other answers it could have given.',
    codeRef: { snippetId: 'degrade-trace', highlightLines: [1, 2, 3, 4] },
    metrics: { toolCalls: 1, retries: 5, tokensIn: 1800, latencyMs: 6000, estCostUsd: 0.031 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Rented capacity fails on someone else\'s schedule: the guidance for agents is small composable steps with explicit checkpoints, which is exactly what makes a fallback route possible later.',
        sourceId: 'anthropic-building-agents',
      },
    ],
  },
  {
    id: 'gdl-02',
    beat: 'problem',
    label: 'Retries storm the degraded vendor',
    description:
      'The retry policy hammers the degraded vendor with identical payloads — 22 attempts a minute, each re-billed on input tokens. The cache goes stale because the refresh job rides the same dead path, so nothing degrades gracefully; users abandon at 41 seconds.',
    codeRef: { snippetId: 'degrade-trace', highlightLines: [2, 3, 4] },
    metrics: { toolCalls: 22, retries: 22, tokensIn: 6400, latencyMs: 41000, estCostUsd: 0.174, cacheHits: 0 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Retry policy must be capped and jittered (maximum attempts, backoff coefficient, timeouts); unbounded retries convert a latency incident into a cost incident and a queue that never drains.',
        sourceId: 'temporal-activities',
      },
    ],
  },
  {
    id: 'gdl-03',
    beat: 'technique',
    label: 'Rung 2: semantic cache',
    description:
      'Wire the ladder from what you already own. Repeated intents are answered from a similarity-matched snapshot in 236ms — the model call is skipped entirely, so the cached rung costs nothing in output tokens and asks nothing of the degraded vendor.',
    codeRef: { snippetId: 'ladder-yaml', highlightLines: [8, 9, 10, 11] },
    metrics: { cacheHits: 3, toolCalls: 0, tokensIn: 0, latencyMs: -1200, estCostUsd: -0.004 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Provider caching is explicit and metered: declared cache TTLs and cached reads priced below fresh ones are the economics that make a cache rung worth engineering.',
        sourceId: 'gemini-context-caching',
      },
      {
        runtime: 'agent-runtime',
        summary:
          'Conversation and thread state is already checkpointed, so the same normalized intent keys a cache entry and a resume point — degraded answers can cite the state they were computed from.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'gdl-04',
    beat: 'technique',
    label: 'Rung 3: constrained cheaper tier',
    description:
      'A near-miss is not a hit, so route onward. The fallback tier is a smaller self-hosted model with policy bolted on — tools disabled, temperature 0.2, capped output, read-only intents — and it stays available because its capacity is yours rather than rented, so the frontier-tier spend on that request is never billed.',
    codeRef: { snippetId: 'ladder-yaml', highlightLines: [12, 13, 14, 15] },
    metrics: { toolCalls: 1, tokensIn: 900, latencyMs: 1400, estCostUsd: -0.011 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'A self-hosted tier keeps serving when a vendor is degraded because you own the GPUs and the queue: paged KV allocation and continuous batching hold throughput while the rented path is down.',
        sourceId: 'vllm-mp',
      },
      {
        runtime: 'agent-runtime',
        summary:
          'Tool surface is configurable per rung: the fallback tier is registered without write-capable tools, so degraded quality cannot turn into unauthorized action.',
        sourceId: 'mcp-tools',
      },
    ],
  },
  {
    id: 'gdl-05',
    beat: 'technique',
    label: 'Rung 4 + 5 and the deadline',
    description:
      'The last rungs are a templated safe answer — what is confirmed, what failed, no invented action — plus a human handoff with the trace attached. One per-request deadline prunes unreachable rungs (remaining < 1.2s skips cache and tier-2) so the answer lands before the user gives up; a template costs no tokens and buys back the whole budget that retries wasted.',
    codeRef: { snippetId: 'ladder-yaml', highlightLines: [16, 17, 18, 19, 20, 21, 22, 23] },
    metrics: { toolCalls: 0, tokensIn: 120, latencyMs: 40, estCostUsd: -0.008, retries: 0 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Give the whole flow one deadline rather than per-call timeouts: durable workflows cancel sibling activities and route to a compensating step instead of stacking timeouts behind a spinner.',
        sourceId: 'temporal-activities',
      },
    ],
  },
  {
    id: 'gdl-06',
    beat: 'insight',
    label: 'Stale but labeled > absent',
    description:
      'A degraded answer must announce itself: as_of timestamp, policy version, and the one field that may differ. It may restate a snapshot; it may never claim an action it did not perform. Silent wrong answers are the failure mode that turns an outage into a trust incident.',
    codeRef: { snippetId: 'answered-json', highlightLines: [3, 5, 6, 9, 13] },
    metrics: { cacheHits: 1, toolCalls: 0, latencyMs: 0, estCostUsd: 0 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Ungrounded output surfaced as fact is a top-listed LLM risk; disclosure metadata is cheap and it is the difference between a stale answer and a fabricated one.',
        sourceId: 'owasp-llm-top10',
      },
    ],
  },
  {
    id: 'gdl-07',
    beat: 'insight',
    label: 'High-risk intents skip the ladder',
    description:
      'Refunds, cancellations and address changes are classified at the router and excluded from every degraded rung — a cached refund figure is a confident lie with a timestamp, and PII must never enter the cache in the first place. Those requests hand off, and the router says so.',
    codeRef: { snippetId: 'ladder-yaml', highlightLines: [24, 25, 26] },
    metrics: { toolCalls: 0, cacheHits: 0, retries: 0, latencyMs: 60 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Excessive agency is the named risk: while degraded, the agent\'s tool surface should shrink to read-only, and irreversible intents must route to a human checkpoint instead of a cached approximation.',
        sourceId: 'owasp-llm-top10',
      },
      {
        runtime: 'agent-runtime',
        summary:
          'Handoff is a graph node with persisted state, so the human inherits the transcript and the attempted rungs rather than starting the interview again.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'gdl-08',
    beat: 'case',
    label: 'Primary and cache fail together',
    description:
      'A TTL wave plus a shard failover empties the cache while the vendor is still down. Template plus handoff carry 61% of traffic, the green count stays visible on the board, tickets drain inside SLA — the floor holds precisely because it needs no model call.',
    codeRef: { snippetId: 'degrade-trace', highlightLines: [8, 9, 10, 11] },
    metrics: { toolCalls: 2, cacheHits: 0, retries: 1, tokensIn: 400, latencyMs: 900, estCostUsd: 0.002 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Correlated failures are the case that durable execution exists for: the workflow records which rungs were attempted, so replay after recovery does not duplicate the handoff.',
        sourceId: 'temporal-activities',
      },
    ],
  },
  {
    id: 'gdl-09',
    beat: 'case',
    label: 'Canary back, ladder warm',
    description:
      'Restored vendor returns: 5% canary traffic, a 600s window, auto-rollback above 2% errors — and the ladder stays warm (dashed edges, no cold standby) while the cache refills from 12% to 78% hit rate — most traffic rides the warm cache instead of the vendor, so the spend the outage would have caused is not billed.',
    codeRef: { snippetId: 'ladder-yaml', highlightLines: [27, 28, 29, 30] },
    metrics: { toolCalls: 5, cacheHits: 4, latencyMs: 620, estCostUsd: -0.013, retries: 0 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Self-hosted tiering scales admission rather than flipping it off: bounded waiting queues let the owned tier absorb the ramp-back while the canary proves the vendor.',
        sourceId: 'vllm-mp',
      },
    ],
  },
  {
    id: 'gdl-10',
    beat: 'recap',
    label: 'Ladder config',
    description:
      'Recap of the artifact: one deadline, five rungs (primary, cache, constrained tier, template, handoff), similarity and age thresholds, disclosure flags, high-risk exclusions, PII ban, canary rollback percentages.',
    codeRef: { snippetId: 'ladder-yaml', highlightLines: [1, 2, 3, 4, 5, 6, 7] },
    metrics: {},
  },
  {
    id: 'gdl-11',
    beat: 'recap',
    label: 'Game-day drill checklist',
    description:
      'Checklist: kill the primary and confirm the cache answers; kill the cache and confirm the tier; kill both and count templates plus tickets; restore with a canary; check every answer was labeled and no high-risk intent took a degraded path.',
    codeRef: { snippetId: 'answered-json', highlightLines: [11, 12, 16] },
    metrics: {},
  },
];

// ---------- snippets ----------

const snippets: Lesson['snippets'] = {
  'ladder-yaml': {
    lang: 'yaml',
    title: 'Fallback ladder + degradation policy',
    code: `ladder:
  request_deadline_ms: 9000
  rungs:
    - id: primary
      model: frontier-a
      timeout_ms: 4000
      retries: 1
    - id: semantic_cache
      min_similarity: 0.93
      max_age_s: 3600
      require_freshness_label: true
    - id: fallback_tier
      model: small-selfhost-a
      tools: disabled
      temperature: 0.2
    - id: safe_template
      template: degraded_no_action
      disclose: true
    - id: human_handoff
      queue: support_tier2
      attach: [trace_id, attempted_rungs]
  prune:
    skip_rung_when_remaining_ms: 1200
    high_risk_intents: [refund, address_change, cancel_plan]
    high_risk_policy: handoff_only
    pii_in_cache: forbidden
  recovery:
    canary_pct: 5
    ladder_stays_warm: true
    auto_rollback_error_pct: 2.0`,
  },
  'degrade-trace': {
    lang: 'text',
    title: 'Redacted trace: outage → retry storm → rung 4 + 5',
    code: `09:41:02.114 → POST /v1/chat (primary=frontier-a)
09:41:02.120 ← 503 vendor_unavailable · 6ms
09:41:02.121 → retry 1/5 (no fallback configured)
09:41:08.118 ✗ client timeout at 6,000ms · user saw a spinner
09:41:08.997 :: ladder engaged · remaining budget 8,976ms
09:41:09.238 ✓ semantic_cache hit sim=0.958 as_of=08:59 policy_v2
09:41:09.239 :: answered_degraded=true · actions_disabled=true
09:41:14.902 → POST /v1/chat (intent=refund_status · primary)
09:41:18.980 ← timeout 4,080ms · remaining 4,896ms
09:41:18.981 ✗ refund_status: high-risk → cache + template skipped
09:41:19.044 ✓ human_handoff queued t2-8841 · trace attached`,
  },
  'answered-json': {
    lang: 'json',
    title: 'Degraded answer envelope',
    code: `{
  "request_id": "req_4f19",
  "answered_degraded": true,
  "rung": "semantic_cache",
  "as_of": "2026-12-31T08:59:00Z",
  "policy_version": 2,
  "similarity": 0.958,
  "actions_disabled": true,
  "user_visible_badge": "From the 08:59 snapshot · policy v2",
  "diff": {
    "cache_says": "standard returns: 30 days",
    "live_may_differ": "promotion window unclear",
    "invented_action": false
  },
  "remaining_budget_ms": 6878,
  "sla_view": "answered · degraded · disclosed"
}`,
  },
};

// ---------- lesson export ----------

export const lesson: Lesson = {
  id: 'graceful-degradation',
  title: 'Graceful Degradation & Fallback Ladders',
  minutes: 11,
  difficulty: 'intermediate',
  blurb:
    'Outage arithmetic: cache, cheaper tier, safe template, human handoff — with a deadline that prunes the ladder.',
  prereqs: ['tool-loop-deadlock'],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [
    source('anthropic-building-agents'),
    source('temporal-activities'),
    source('gemini-context-caching'),
    source('langgraph-memory'),
    source('vllm-mp'),
    source('mcp-tools'),
    source('owasp-llm-top10'),
  ],
  checkpointQuestion: {
    prompt:
      'The frontier vendor is returning 503s. A user asks "did my refund go out?" — which ladder behaviour is correct?',
    options: [
      'Answer from the semantic cache since it is the fastest rung, matching on similarity',
      'Retry the primary with the same payload until the deadline, then show a generic apology',
      'Treat refund as high-risk: skip cache, fallback tier and template, and hand off to a human with the trace attached',
      'Route to the cheaper tier with tools enabled so it can look the refund up live',
    ],
    correctIndex: 2,
    explanation:
      'Degraded rungs are for low-risk intents. Irreversible or money-moving requests need live state, must not be answered from a snapshot with PII in it, and should route to a human checkpoint with attempted rungs attached.',
  },
};
