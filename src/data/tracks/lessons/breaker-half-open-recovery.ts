// Lesson: breaker-half-open-recovery — "Breaker Recovery, Bulkheads & Backpressure".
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

function caller(sublabel: string, state?: NodeState, cells?: SceneCell[]): SceneNode {
  return node('caller', 'message', 'Agent Loop', 28, 192, 190, 144, { sublabel, state, cells });
}

function br(sublabel: string, state?: NodeState, cells?: SceneCell[]): SceneNode {
  return node('br', 'checkpoint', 'Breaker', 262, 112, 200, 172, { sublabel, state, cells });
}

function probeDep(sublabel: string, state?: NodeState, cells?: SceneCell[]): SceneNode {
  return node('probe', 'tool', 'Dependency: email', 506, 24, 200, 144, { sublabel, state, cells });
}

function poolDep(sublabel: string, state?: NodeState, cells?: SceneCell[]): SceneNode {
  return node('pool2', 'tool', 'Dependency: search', 506, 192, 200, 144, { sublabel, state, cells });
}

function shed(sublabel: string, state?: NodeState, cells?: SceneCell[]): SceneNode {
  return node('shed', 'cache', 'Priority Queue', 28, 24, 190, 144, { sublabel, state, cells });
}

function tel(sublabel: string, state?: NodeState, cells?: SceneCell[]): SceneNode {
  return node('tel', 'checkpoint', 'Telemetry', 756, 24, 176, 312, { sublabel, state, cells });
}

const c = (key: string, val: string, state?: NodeState): SceneCell => cell(key, val, state);

// ---------- edges ----------

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-caller-shed', 'caller', 'shed', 'tool-call', { label: 'enqueue' }),
    edge('e-shed-br', 'shed', 'br', 'tool-call', { label: 'admit' }),
    edge('e-br-probe', 'br', 'probe', 'tool-call', { label: 'email' }),
    edge('e-br-pool', 'br', 'pool2', 'tool-call', { label: 'search' }),
    edge('e-br-tel', 'br', 'tel', 'checkpoint', { label: 'emit' }),
    edge('e-tel-caller', 'tel', 'caller', 'fallback', { label: 'shed / alert' }),
  ];
}

// ---------- per-step scenes ----------

function s1(): SceneSpec {
  const nodes = [
    shed('13 waiting · 0 admitted', 'idle', [
      c('q1', 'email jobs ×8', 'locked'),
      c('q2', 'search jobs ×5', 'locked'),
      c('admit', 'held by OPEN', 'locked'),
    ]),
    caller('turn 14 · no new facts', 'active', [
      c('waste', 'turns ×3', 'conflict'),
      c('ask', '"did the refund go out?"'),
    ]),
    br('OPEN since 09:12 · cool-off 45s', 'locked', [
      c('state', 'OPEN', 'locked'),
      c('rej', '41 fast rejects'),
      c('scope', 'covers ALL tools', 'conflict'),
      c('heal', 'no self-heal path', 'conflict'),
    ]),
    probeDep('never reached', 'dead'),
    poolDep('healthy · starved', 'dead', [c('why', 'shares one breaker', 'conflict')]),
    tel('dashboards look green', 'active', [
      c('err', 'upstream errors 0'),
      c('lat', 'p95 4ms (local)'),
      c('impact', 'hidden', 'conflict'),
    ]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-caller-shed': { state: 'active' },
    'e-shed-br': { state: 'idle', label: 'held' },
    'e-br-tel': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-held', 'reject 503', 232, 300, 'tool-req', 'waiting')],
    callout(
      40,
      356,
      'The breaker parked OPEN after the deadlock incident.\nRejects cost no tokens — but the feature is dark\nand nothing is trying to heal it.',
      'warn',
    ),
  );
}

function s2(): SceneSpec {
  const nodes = [
    shed('63 waiting · queue spill', 'spill', [
      c('ovf', 'oldest 9 dropped', 'spill'),
      c('admit', 'gate removed', 'conflict'),
    ]),
    caller('74 calls in one tick', 'conflict', [c('storm', 'retriers released', 'conflict')]),
    br('CLOSED (forced by ops)', 'conflict', [
      c('state', 'CLOSED by hand', 'conflict'),
      c('inflight', '74 in-flight'),
      c('fail', '52/52 upstream 5xx', 'conflict'),
      c('scope', 'email + search', 'conflict'),
    ]),
    probeDep('sick · p95 1,203ms', 'conflict', [
      c('q', '71 queued', 'conflict'),
      c('to', 'timeout 1200ms', 'conflict'),
    ]),
    poolDep('collateral · p95 912ms', 'conflict', [
      c('pool', '12 slots eaten by email', 'conflict'),
    ]),
    tel('alert storm · 11 pages', 'conflict', [
      c('rate', 'error_rate 1.00', 'conflict'),
      c('osc', 'CLOSE→OPEN ×1', 'conflict'),
      c('impact', 'user-facing 100%', 'conflict'),
    ]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-caller-shed': { state: 'conflict' },
    'e-shed-br': { state: 'conflict', label: 'flood' },
    'e-br-probe': { state: 'conflict' },
    'e-br-pool': { state: 'conflict' },
  });
  return scene(
    nodes,
    edges,
    [
      tok('t-stampede', '×74 at once', 470, 96, 'tool-req', 'blocked'),
      tok('t-reb', 'retry burst', 470, 264, 'flush', 'waiting'),
    ],
    callout(
      40,
      356,
      'Ops forced it CLOSED. 74 retriers stampede a sick API.\nHealthy search pays for email: one shared breaker\nmeans one shared failure domain.',
      'error',
    ),
  );
}

function s3(): SceneSpec {
  const nodes = [
    shed('13 waiting · 1 slot', 'active', [
      c('admit', 'probe slot only', 'locked'),
      c('rest', 'rest rejected fast'),
    ]),
    caller('waiting on one probe', 'idle', [c('turn', 'turn 14 parked')]),
    br('HALF_OPEN · budget 1 probe', 'active', [
      c('state', 'HALF_OPEN', 'active'),
      c('budget', 'max_probes 1', 'locked'),
      c('blast', '@1 request blast radius', 'locked'),
    ]),
    probeDep('1 probe in-flight', 'active', [c('p1', 'email.status · guarded')]),
    poolDep('held at reject', 'idle', [c('wait', 'no traffic yet')]),
    tel('probe ledger open', 'active', [
      c('m1', 'probe#1 → 200 · 412ms'),
      c('m2', 'consecutive_ok 1/3'),
    ]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-shed-br': { state: 'active', label: 'admit 1' },
    'e-br-probe': { state: 'active', label: 'probe' },
    'e-br-pool': { state: 'idle', label: 'rejected' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-probe1', 'probe #1', 470, 120, 'tool-req', 'moving')],
    callout(
      40,
      356,
      'Half-open admits exactly one probe per cool-off window.\nEverything else still gets a cheap, honest reject.\nRecovery is tested, not assumed.',
      'info',
    ),
  );
}

function s4(): SceneSpec {
  const nodes = [
    shed('12 waiting · ramping', 'active', [c('admit', 'probes 2 · ok 2/3', 'active')]),
    caller('observing probes', 'idle', [c('turn', 'turn 15 · patient')]),
    br('HALF_OPEN · ok 2/3', 'active', [
      c('rule1', 'N ok → CLOSED', 'locked'),
      c('rule2', 'any fail → OPEN', 'locked'),
      c('ok', '2/3 consecutive', 'active'),
      c('reset', 'fail resets counter', 'conflict'),
    ]),
    probeDep('probes 388–412ms', 'active', [
      c('p2', 'probe#2 → 200 · 388ms'),
      c('p3', 'probe#3 pending', 'active'),
    ]),
    poolDep('held at reject', 'idle'),
    tel('probe ledger', 'active', [
      c('m1', 'ok 2 · fail 0'),
      c('m2', 'window 45s'),
      c('m3', 'closed_at null'),
    ]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-shed-br': { state: 'active', label: 'admit 1' },
    'e-br-probe': { state: 'active', label: 'probe#3' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-probe3', 'probe #3', 470, 96, 'tool-req', 'moving')],
    callout(
      40,
      356,
      'Three consecutive probe successes → CLOSED.\nOne failure → OPEN again, with a longer window.\nConsecutive, not cumulative: flap cannot drift closed.',
      'info',
    ),
  );
}

function s5(): SceneSpec {
  const nodes = [
    shed('11 waiting · off-phase', 'idle', [c('admit', 'next slot 3.4s', 'locked')]),
    caller('backoff observed', 'idle', [c('turn', 'turn 15 · no re-fire')]),
    br('OPEN · cool-off 3.4s (was 2s)', 'locked', [
      c('state', 'OPEN', 'locked'),
      c('exp', '2 → 4 → 8 → 16s'),
      c('cap', 'cap 300s', 'locked'),
      c('jit', 'jitter ±40%', 'active'),
    ]),
    probeDep('resting · 0 in-flight', 'dead'),
    poolDep('held at reject', 'idle'),
    tel('40 replicas, 40 schedules', 'active', [
      c('m1', 'probe spread 0.9–3.4s'),
      c('m2', 'lockstep avoided', 'hit'),
      c('m3', 'probe timeout 1200ms'),
    ]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-br-probe': { state: 'dashed', label: 'next 3.4s' },
    'e-shed-br': { state: 'idle', label: 'held' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-cool', 'cool-off 3.4s', 300, 320, 'flush', 'waiting')],
    callout(
      40,
      356,
      'Re-open grows exponentially, capped, with jitter.\nWithout jitter, 40 replicas probe in the same second\nand re-create the outage you just survived.',
      'info',
    ),
  );
}

function s6(): SceneSpec {
  const nodes = [
    shed('2 pools · 2 admission gates', 'active', [
      c('email', 'email pool ≤ 2 in-flight', 'conflict'),
      c('search', 'search pool ≤ 12', 'hit'),
      c('rule', 'no shared slots', 'locked'),
    ]),
    caller('search answers flowing', 'active', [c('turn', 'turn 16 · grounded')]),
    br('per-dependency breakers', 'active', [
      c('email', 'email_api: OPEN', 'conflict'),
      c('search', 'search_api: CLOSED', 'hit'),
      c('rule', 'no shared state', 'locked'),
      c('span', 'key = dep, not tool-loop', 'locked'),
    ]),
    probeDep('isolated · 0 spill', 'dead', [c('note', 'failures stay inside its bucket')]),
    poolDep('healthy · p95 233ms', 'hit', [
      c('qps', '12 rps served', 'hit'),
      c('imp', 'user impact 0%', 'hit'),
    ]),
    tel('blast radius visible now', 'hit', [
      c('m1', 'email rejected 41'),
      c('m2', 'search rejected 0', 'hit'),
      c('m3', 'shared breaker: 32 lost', 'conflict'),
    ]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-br-probe': { state: 'conflict', label: 'bulkhead: email' },
    'e-br-pool': { state: 'active', label: 'bulkhead: search' },
    'e-caller-shed': { state: 'active' },
    'e-shed-br': { state: 'active', label: 'per-dep admit' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-search', 'query: returns policy', 470, 264, 'tool-req', 'moving')],
    callout(
      40,
      356,
      'One breaker and one in-flight pool per dependency.\nEmail being sick stops gating search entirely.\nIsolation is what kills the spillover.',
      'ok',
    ),
  );
}

function s7(): SceneSpec {
  const nodes = [
    shed('41 queued · floor = high', 'active', [
      c('keep', 'refund · order_status · live', 'locked'),
      c('defer', 'digest · marketing', 'spill'),
      c('replay', '9 deferred → ramp later', 'active'),
    ]),
    caller('prioritised calls ride', 'active', [c('turn', 'turn 16 · refund checked', 'active')]),
    br('admit by priority + bulkhead', 'active', [
      c('gate', 'high floor passes', 'active'),
      c('drop', 'low floor shed', 'spill'),
      c('why', 'capacity < demand', 'conflict'),
    ]),
    probeDep('2 slots only', 'conflict', [c('cap', 'max_inflight 2', 'locked')]),
    poolDep('spare capacity', 'hit'),
    tel('shedding is a decision', 'active', [
      c('m1', 'kept 32 · deferred 9'),
      c('m2', 'reject reason attached', 'hit'),
      c('m3', '0 timeouts', 'hit'),
    ]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-caller-shed': { state: 'active', label: 'tag priority' },
    'e-shed-br': { state: 'active', label: 'admit high' },
    'e-tel-caller': { state: 'active', label: 'shed signal' },
  });
  return scene(
    nodes,
    edges,
    [
      tok('t-keep', 'refund_check', 232, 240, 'tool-req', 'moving'),
      tok('t-defer', 'digest → wait', 232, 96, 'flush', 'waiting'),
    ],
    callout(
      40,
      356,
      'Shedding is a policy, not an accident.\nRefund checks ride; digests wait for the ramp.\nReject with a reason, replay after recovery.',
      'ok',
    ),
  );
}

function s8(): SceneSpec {
  const nodes = [
    shed('9 deferred · replaying', 'active', [
      c('replay', 'digest 04:21 sent', 'hit'),
      c('depth', 'queue draining', 'active'),
    ]),
    caller('emails going out', 'active', [c('turn', 'turn 18 · confirmed')]),
    br('CLOSED · warm-up 25%', 'active', [
      c('state', 'CLOSED', 'active'),
      c('probes', '3/3 ok · avg 434ms', 'hit'),
      c('ceiling', '10 → 25 → 50% (15s)', 'active'),
      c('ramp', 'full rate at 60s', 'locked'),
    ]),
    probeDep('recovered · 12 rps', 'hit', [
      c('ok', '0 errors in window', 'hit'),
      c('lat', 'p95 402ms', 'hit'),
    ]),
    poolDep('healthy · 12 rps', 'hit'),
    tel('impact curve falls', 'hit', [
      c('m1', 'rejected 41 → 3'),
      c('m2', 'p95 1203 → 402ms', 'hit'),
      c('m3', 'deferrals 9 → 0', 'hit'),
    ]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-br-probe': { state: 'active', label: 'ramp 25%' },
    'e-br-pool': { state: 'active' },
    'e-shed-br': { state: 'active', label: 'replay' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-ramp', 'ramp 25%', 470, 96, 'tool-req', 'moving')],
    callout(
      40,
      356,
      'Recovered: probes passed, breaker closed, ceiling ramps.\nDumping full traffic back at once is how you\nbuild the next stampede on the grave of the last.',
      'ok',
    ),
  );
}

function s9(): SceneSpec {
  const nodes = [
    shed('held · dep quarantined', 'locked', [
      c('park', 'search jobs parked', 'locked'),
      c('email', 'email traffic normal', 'hit'),
    ]),
    caller('degraded on purpose', 'active', [
      c('turn', 'turn 19 · "search unavailable"'),
      c('ux', 'no flip-flop shown', 'locked'),
    ]),
    br('search_api: QUARANTINED', 'locked', [
      c('state', 'QUARANTINED', 'locked'),
      c('hist', 'CLOSE↔OPEN ×3 / 10m', 'conflict'),
      c('email', 'email_api still CLOSED', 'hit'),
      c('exit', 'manual probe + oncall', 'active'),
    ]),
    probeDep('steady · 12 rps', 'hit', [c('iso', 'unaffected by quarantine', 'hit')]),
    poolDep('flapping · p95 340–1180ms', 'conflict', [
      c('osc', 'ok/fail/ok/fail', 'conflict'),
    ]),
    tel('quarantine paged a human', 'active', [
      c('m1', 'oscillation detected', 'conflict'),
      c('m2', 'auto-quarantine fired', 'active'),
      c('m3', 'users shielded', 'hit'),
    ]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-br-pool': { state: 'conflict', label: 'parked' },
    'e-br-probe': { state: 'active' },
    'e-tel-caller': { state: 'active', label: 'stable degrade text' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-flap', 'ok·fail·ok·fail', 470, 264, 'flush', 'blocked')],
    callout(
      40,
      356,
      'A flaky dependency oscillates: 3 transitions in 10m.\nAuto-quarantine it and page — never let users watch\nthe breaker flicker between working and not.',
      'warn',
    ),
  );
}

function s10(): SceneSpec {
  const nodes = [
    shed('floor high · pools 2 / 12', 'active', [
      c('keep', 'refund · order_status', 'locked'),
      c('defer', 'digest · marketing', 'spill'),
    ]),
    caller('budgets + bulkheads wired', 'active', [c('turn', 'turn 20 · healthy')]),
    br('thresholds · half-open · ramp', 'active', [
      c('thr', '5 errors / 30s', 'locked'),
      c('open', '45s → exp 2→300s + jitter', 'locked'),
      c('half', '1 probe · 3 ok to close', 'locked'),
      c('ramp', '10 → 100% over 60s', 'active'),
    ]),
    probeDep('bucket: 2 in-flight', 'hit'),
    poolDep('bucket: 12 in-flight', 'hit'),
    tel('config is the artifact', 'active', [
      c('m1', 'transitions 1 / 6h', 'hit'),
      c('m2', 'shed replays logged', 'hit'),
      c('m3', 'quarantines 0', 'hit'),
    ]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-br-probe': { state: 'active' },
    'e-br-pool': { state: 'active' },
    'e-br-tel': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-cfg', 'deploy config', 300, 336, 'write', 'moving')],
    callout(
      40,
      356,
      'The config carries it: thresholds, half-open probes,\nper-dependency bulkheads, a priority floor, a ramp.\nIf it is not declared, it is a folklore ritual.',
      'info',
    ),
  );
}

function s11(): SceneSpec {
  const nodes = [
    shed('replay path drilled', 'hit', [
      c('drill', 'game day: kill email_api'),
      c('proof', 'deferrals drained in 90s', 'hit'),
    ]),
    caller('checklist in code review', 'active', [
      c('pr', 'breaker id = dep id', 'locked'),
      c('pr2', 'probe timeout < budget', 'locked'),
    ]),
    br('recovery checklist', 'hit', [
      c('k1', 'one breaker per dependency', 'locked'),
      c('k2', '1 probe / window, N ok to close', 'locked'),
      c('k3', 'exp backoff + jitter + cap', 'locked'),
      c('k4', 'ramp ceiling after close', 'locked'),
    ]),
    probeDep('drilled', 'hit'),
    poolDep('drilled', 'hit'),
    tel('evidence, not vibes', 'hit', [
      c('m1', 'blast radius ≤ 1 probe'),
      c('m2', 'spillover measured = 0', 'hit'),
      c('m3', 'oscillation → quarantine', 'active'),
    ]),
  ];
  const edges = patch(baseEdges(), 'e-tel-caller', { state: 'dashed', label: 'review loop' });
  return scene(
    nodes,
    edges,
    [tok('t-drill', 'game day', 828, 356, 'read', 'done')],
    callout(
      40,
      356,
      'Recovery is a path you test, not a button ops fear.\nBreak the dependency on purpose, watch probes, ramp,\nshed and replay — then believe your own dashboard.',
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
    id: 'bor-01',
    beat: 'problem',
    label: 'Parked OPEN',
    description:
      'After the tool-loop deadlock, the breaker stayed OPEN. Every call is rejected in milliseconds, which is genuinely cheap — no upstream tokens are spent and no retry bill accrues — but the feature is dark, the agent wastes turns on refusals, and nothing in the design tries to heal the dependency.',
    codeRef: { snippetId: 'probe-trace', highlightLines: [1, 2] },
    metrics: { toolCalls: 0, retries: 3, latencyMs: -1190, estCostUsd: -0.003 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Retry policy belongs to the execution layer, not the model: activities declare maximum attempts, backoff and timeouts, so the agent loop observes a terminal failure instead of re-issuing calls.',
        sourceId: 'temporal-activities',
      },
    ],
  },
  {
    id: 'bor-02',
    beat: 'problem',
    label: 'Forced CLOSED → stampede',
    description:
      'Ops reset the breaker by hand. Every parked retrier releases at once, 74 in-flight requests stampede a still-sick email API, and because all tools share one breaker the healthy search dependency is starved by the same pool — collateral failure, not recovery.',
    codeRef: { snippetId: 'bulkhead-json', highlightLines: [4, 5, 6, 7] },
    metrics: { toolCalls: 74, retries: 74, tokensIn: 3100, latencyMs: 12600, estCostUsd: 0.048 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Tool servers are independent failure domains in MCP — a single client-side breaker over all tools converts a sick email server into an outage for a healthy search server.',
        sourceId: 'mcp-tools',
      },
      {
        runtime: 'hosted-api',
        summary:
          '"Building effective agents" argues for small, composable, well-instrumented patterns; a workflow that recovers by heroic manual reset is a workflow whose guardrails were never designed.',
        sourceId: 'anthropic-building-agents',
      },
    ],
  },
  {
    id: 'bor-03',
    beat: 'technique',
    label: 'Half-open: one probe',
    description:
      'Insert a half-open state: after cool-off, admit exactly one probe with a hard timeout. All other callers still get a fast, honest reject, so the blast radius of a wrong guess is one request.',
    codeRef: { snippetId: 'breaker-yaml', highlightLines: [4, 5, 6, 7] },
    metrics: { toolCalls: 1, retries: 0, latencyMs: 420, estCostUsd: 0.0004 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'The probe is an ordinary activity: it inherits a start-to-close timeout, so a hung dependency cannot hold the half-open slot forever.',
        sourceId: 'temporal-activities',
      },
    ],
  },
  {
    id: 'bor-04',
    beat: 'technique',
    label: 'Probe arithmetic',
    description:
      'Define the transition rules: N consecutive probe successes move to CLOSED; a single failure moves back to OPEN with a longer window and resets the streak. Consecutive, not cumulative — a flapping dependency cannot drift closed on old evidence.',
    codeRef: { snippetId: 'probe-trace', highlightLines: [3, 4, 5, 6] },
    metrics: { toolCalls: 3, retries: 1, latencyMs: 486, estCostUsd: 0.001 },
  },
  {
    id: 'bor-05',
    beat: 'technique',
    label: 'Backoff with jitter',
    description:
      'Cool-off grows exponentially and is capped, with jitter so replicas are off-phase. Across 40 worker processes, deterministic timers would concentrate every probe in the same second and re-create the outage.',
    codeRef: { snippetId: 'breaker-yaml', highlightLines: [8, 9, 10, 11] },
    metrics: { toolCalls: 1, retries: 2, latencyMs: 1200, estCostUsd: 0.0012 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Exponential backoff with a jitter coefficient and a maximum interval is retry-policy configuration — encode it in the workflow runtime so every worker computes a different schedule.',
        sourceId: 'temporal-activities',
      },
    ],
  },
  {
    id: 'bor-06',
    beat: 'insight',
    label: 'Per-dependency bulkheads',
    description:
      'Key the breaker by dependency, not by tool loop: a separate breaker plus a separate in-flight pool per dependency. Email stays capped at 2 in-flight while search serves 12, so email failures no longer gate search; the wasted re-attempts those 32 search calls would have paid for never happen, which is where the saving comes from.',
    codeRef: { snippetId: 'breaker-yaml', highlightLines: [12, 13, 14, 15, 16, 17, 18] },
    metrics: { toolCalls: 9, latencyMs: 240, estCostUsd: -0.006, retries: 0 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Serving stacks solve the same problem with admission control: bounded waiting queues and preemption keep one overloaded workload from consuming the KV and scheduling capacity of another.',
        sourceId: 'pagedattention-paper',
      },
    ],
  },
  {
    id: 'bor-07',
    beat: 'insight',
    label: 'Shed by priority',
    description:
      'Under-saturated capacity is a scheduling decision: keep refund checks and order status, defer digests and marketing sends, and reject the deferred ones with a reason so they replay after the ramp. Deferred digests make no model call at all, so their tokens are simply not spent.',
    codeRef: { snippetId: 'breaker-yaml', highlightLines: [19, 20, 21, 22] },
    metrics: { toolCalls: 4, tokensIn: -1400, retries: 0, latencyMs: 60 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Unbounded consumption is a named LLM risk: an agent that keeps calling tools against a sick dependency converts an outage into a bill. A declared priority floor bounds both.',
        sourceId: 'owasp-llm-top10',
      },
      {
        runtime: 'agent-runtime',
        summary:
          'Checkpointed thread state is where deferred work survives: park the shed subtasks in checkpointed state and replay them when the breaker closes.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'bor-08',
    beat: 'case',
    label: 'Recovery ramp',
    description:
      'The dependency heals: three probes pass in 45s, the breaker closes, and a warm-up ceiling ramps 10 → 25 → 50 → 100% in 15s steps. Skipping the ramp would put the whole backlogged queue on the API in one tick, so the ceiling is what turns recovery into recovery.',
    codeRef: { snippetId: 'breaker-yaml', highlightLines: [23, 24, 25] },
    metrics: { toolCalls: 22, retries: 0, latencyMs: 310, estCostUsd: 0.009 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Restored serving capacity has to be proven under load: paged KV allocation and queue metrics are what tell you a ramp is safe rather than optimistic.',
        sourceId: 'pagedattention-paper',
      },
      {
        runtime: 'hosted-api',
        summary:
          'Hosted rate limits are per-key and per-minute; a ramp keeps a recovered integration inside its limit instead of trading an outage for a 429 storm.',
        sourceId: 'anthropic-building-agents',
      },
    ],
  },
  {
    id: 'bor-09',
    beat: 'case',
    label: 'Oscillating dependency',
    description:
      'Search never settles: closed→open three times in ten minutes. Instead of exposing that flicker to users, the runtime quarantines the dependency, pages oncall, and holds a stable degraded answer for that intent while the email bulkhead keeps serving — the abandoned calls are never sent, so their spend is never billed.',
    codeRef: { snippetId: 'probe-trace', highlightLines: [8, 9, 10] },
    metrics: { toolCalls: 3, retries: 0, latencyMs: 60, estCostUsd: -0.002 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'An oscillating dependency is a workflow signal, not a UI state: emit the transition count, quarantine automatically, and require a human to lift it.',
        sourceId: 'temporal-activities',
      },
    ],
  },
  {
    id: 'bor-10',
    beat: 'recap',
    label: 'Breaker config',
    description:
      'Recap: thresholds, open duration, half-open probe budget, backoff with jitter, per-dependency bulkheads, priority floor and warm-up ramp all live in one declarative config that ships with the agent.',
    codeRef: { snippetId: 'breaker-yaml', highlightLines: [1, 2, 3] },
    metrics: {},
  },
  {
    id: 'bor-11',
    beat: 'recap',
    label: 'Recovery checklist',
    description:
      'Checklist: breaker keyed per dependency; one probe per cool-off window; N consecutive successes to close; exponential backoff with jitter and a cap; in-flight pool per dependency; priority shed floor; ramp after close; quarantine on oscillation, drilled in a game day.',
    codeRef: { snippetId: 'probe-trace', highlightLines: [2, 11] },
    metrics: {},
  },
];

// ---------- snippets ----------

const snippets: Lesson['snippets'] = {
  'breaker-yaml': {
    lang: 'yaml',
    title: 'Breaker, bulkhead and shedding policy',
    code: `breaker:
  failure_threshold: 5          # errors in a rolling 30s window
  open_duration_s: 45
  half_open:
    max_probes: 1
    probes_required_success: 3
    probe_timeout_ms: 1200
  backoff:
    strategy: exponential_jitter
    base_s: 2
    cap_s: 300
bulkheads:
  - dep: email_api
    max_inflight: 2
    priority_floor: high
  - dep: search_api
    max_inflight: 12
    priority_floor: low
shedding:
  enabled: true
  keep: [refund_check, order_status]
  defer: [digest, marketing_email]
warmup_ramp:
  start_ceiling: 0.10
  step_s: 15`,
  },
  'probe-trace': {
    lang: 'text',
    title: 'Redacted ops trace: probe → close → ramp → quarantine',
    code: `→ email.send (breaker=OPEN)         ← 503 breaker_open · 0ms · upstream not called
:: cool-off 45s elapsed → HALF_OPEN · probe budget 1
→ probe#1 email.status              ← 200 · 412ms  · consecutive_ok 1/3
→ probe#2 email.status              ← 200 · 388ms  · consecutive_ok 2/3
→ probe#3 email.status              ← 200 · 501ms  · consecutive_ok 3/3
:: HALF_OPEN → CLOSED · warm-up ceiling 10% → 25% → 50% (step 15s)
→ search.query                      ← 500 · 1203ms timeout
:: search_api → OPEN · backoff 2s + jitter 1.4s → next probe 3.4s
:: email_api bucket CLOSED, still serving 12 rps
:: search_api transitions 3/10m → QUARANTINED · oncall paged
✓ digest_04:21 replayed from shed queue after ramp`,
  },
  'bulkhead-json': {
    lang: 'json',
    title: 'Telemetry: per-dependency buckets',
    code: `{
  "window_s": 60,
  "deps": {
    "email_api": {
      "state": "open",
      "inflight": 0,
      "rejected_fast": 41,
      "probe_next_in_s": 12.4
    },
    "search_api": {
      "state": "closed",
      "inflight": 7,
      "p95_ms": 233,
      "user_impact_pct": 0
    }
  },
  "shed": { "deferred": 9, "kept": 32, "floor": "high" },
  "shared_breaker_would_have_rejected": 32
}`,
  },
};

// ---------- lesson export ----------

export const lesson: Lesson = {
  id: 'breaker-half-open-recovery',
  title: 'Breaker Recovery, Bulkheads & Backpressure',
  minutes: 12,
  difficulty: 'advanced',
  blurb:
    'Half-open probes, exponential cool-off with jitter, per-dependency bulkheads and priority shedding — recovering without stampeding.',
  prereqs: ['tool-loop-deadlock'],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [
    source('temporal-activities'),
    source('mcp-tools'),
    source('anthropic-building-agents'),
    source('langgraph-memory'),
    source('pagedattention-paper'),
    source('owasp-llm-top10'),
  ],
  checkpointQuestion: {
    prompt:
      'Your email-tool breaker is OPEN and ops want it force-closed during an incident. What should a half-open design do instead?',
    options: [
      'Close it and let queued retries drain, since fast rejects are worse than slow successes',
      'Admit one probe per cool-off window; require N consecutive successes to close, ramp the request ceiling, and keep a separate breaker plus in-flight pool per dependency',
      'Reset the failure counter and double the retry budget so the dependency recovers faster',
      'Move every tool onto one shared breaker so failures are easier to read on one dashboard',
    ],
    correctIndex: 1,
    explanation:
      'One guarded probe bounds the blast radius of a wrong guess, consecutive-success arithmetic prevents flapping drift, the ramp avoids a stampede on close, and per-dependency bulkheads stop a sick email API from starving healthy traffic.',
  },
};
