// Lesson: prompt-cache-economy — "Prompt Cache Economy Across Turns".
// Deterministic scene builder (§4.3): pure function of stepIndex.

import { cell, edge, node, patch, patchMany, scene, callout, tok } from '../../scenes/common';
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

function pwin(cells: SceneCell[], sublabel: string, state?: NodeState): SceneNode {
  return node('pwin', 'context-window', 'Prompt Layout', 24, 24, 440, 320, {
    sublabel,
    state,
    cells,
  });
}

function tools(sublabel: string, state?: NodeState): SceneNode {
  return node('tools', 'tool', 'Tool Registry', 490, 24, 200, 70, { sublabel, state });
}

function model(sublabel: string, state?: NodeState): SceneNode {
  return node('model', 'router', 'Model API', 490, 120, 200, 70, { sublabel, state });
}

function cache(sublabel: string, state?: NodeState): SceneNode {
  return node('cache', 'cache', 'Prefix Cache', 490, 216, 200, 70, { sublabel, state });
}

function req(sublabel: string, state?: NodeState): SceneNode {
  return node('req', 'message', 'Incoming Turn', 720, 24, 216, 70, { sublabel, state });
}

function ledger(cells: SceneCell[], sublabel: string, state?: NodeState): SceneNode {
  return node('ledger', 'checkpoint', 'Cache Ledger', 720, 120, 216, 196, {
    sublabel,
    state,
    cells,
  });
}

// ---------- cells ----------

const c = (key: string, val: string, state?: NodeState): SceneCell => cell(key, val, state);

const T1 = 'turn 1 · refund?';
const T2 = 'turn 2 · order id';
const T3 = 'turn 3 · warranty';
const T4 = 'turn 4 · form sent';

function baseCells(): SceneCell[] {
  return [c('sys', 'policy preamble'), c('defs', 'tools v4.1')];
}

function ledgerRows(write: string, read: string, net: string, note?: string): SceneCell[] {
  return [
    c('write', write, 'active'),
    c('read', read, 'hit'),
    c('net', net, 'mutated'),
    ...(note === undefined ? [] : [c('ttl', note, 'idle')]),
  ];
}

// ---------- edges ----------

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-req-model', 'req', 'model', 'prompt-flow', { label: 'turn' }),
    edge('e-tools-pwin', 'tools', 'pwin', 'tool-call', { label: 'schemas' }),
    edge('e-pwin-model', 'pwin', 'model', 'prompt-flow', { label: 'prefill' }),
    edge('e-model-cache', 'model', 'cache', 'checkpoint', { label: 'breakpoint' }),
    edge('e-model-ledger', 'model', 'ledger', 'citation', { label: 'usage' }),
    edge('e-ledger-cache', 'ledger', 'cache', 'fallback', { label: 'account' }),
  ];
}

// ---------- per-step scenes ----------

function s1(): SceneSpec {
  const nodes = [
    pwin(
      [
        c('hdr', 'ts · req_id FIRST', 'conflict'),
        ...baseCells(),
        c('t1', T1, 'active'),
        c('t2', T2, 'active'),
        c('t3', T3, 'active'),
        c('t4', T4, 'active'),
      ],
      'turn 5 of a support session',
      'conflict',
    ),
    tools('v4.1 pinned', 'active'),
    model('cold prefill 8.4k', 'active'),
    cache('0 hits · never matches', 'idle'),
    req('user: refund status?', 'active'),
    ledger(ledgerRows('9,150 tok', '0 tok', '81,300 paid'), 'every turn re-billed', 'mutated'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-req-model': { state: 'active' },
    'e-pwin-model': { state: 'active' },
    'e-model-cache': { state: 'conflict' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-turn5', 'turn 5', 620, 40, 'query', 'moving')],
    callout(
      40,
      356,
      'The dynamic header sits at the TOP of the prompt.\nTimestamp and request id change on every turn.\nNothing before the first token ever matches a cache.',
      'warn',
    ),
  );
}

function s2(): SceneSpec {
  const nodes = [
    pwin(
      [
        c('hdr', 'ts · req_id FIRST', 'conflict'),
        c('sys', 'policy preamble v9'),
        c('defs', 'tools v4.1'),
        c('t1', T1),
        c('t2', T2),
        c('t3', T3),
        c('t4', T4),
        c('t5', 'turn 5 · escalated'),
        c('tail', 'cumulative billed', 'spill'),
      ],
      'turn 9 · 9.61k tok billed again',
      'conflict',
    ),
    tools('v4.1 pin', 'idle'),
    model('MISS → 1.0x full price', 'conflict'),
    cache('LRU evicted: nothing reused', 'dead'),
    req('user: warranty void?', 'active'),
    ledger(ledgerRows('9,610 tok', '0 tok', '81,300 paid', 'ttl unused'), 'bar grows every turn', 'conflict'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-pwin-model': { state: 'conflict' },
    'e-model-cache': { state: 'conflict' },
    'e-model-ledger': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-bill', 'full price', 620, 136, 'write', 'moving')],
    callout(
      40,
      356,
      'Nine turns × the whole prompt = 81,300 paid tokens.\nThe cumulative bar only grows: no write was ever amortized.\nLatency is the same cold prefill every single turn.',
      'error',
    ),
  );
}

function s3(): SceneSpec {
  const nodes = [
    pwin(
      [
        c('sys', 'policy preamble v9', 'locked'),
        c('defs', 'tools v4.1', 'locked'),
        c('t1', T1),
        c('t2', T2),
        c('t3', T3),
        c('t4', T4),
        c('apnd', 'turn 9 appended', 'active'),
        c('dyn', 'ts · req_id LAST', 'mutated'),
      ],
      'append-only: | system | tools | turns | new turn | tail',
      'mutated',
    ),
    tools('v4.1 pinned', 'locked'),
    model('stable prefix 6.1k', 'active'),
    cache('layout fixed', 'idle'),
    req('turn 9 payload', 'active'),
    ledger(ledgerRows('pending', 'pending', '0 delta', 'ttl 300s'), 'awaiting first write', 'idle'),
  ];
  const edges = patch(baseEdges(), 'e-req-model', { state: 'active' });
  return scene(
    nodes,
    edges,
    [tok('t-move', 'dyn → tail', 620, 84, 'write', 'moving')],
    callout(
      40,
      356,
      'Rebuild the request as append-only: system block, tool defs,\nrolling turns, the new turn, and the volatile fields LAST.\nPrefix bytes now repeat exactly from turn to turn.',
      'info',
    ),
  );
}

function s4(): SceneSpec {
  const nodes = [
    pwin(
      [
        c('sys', '2,012 tok', 'locked'),
        c('defs', '1,214 tok', 'locked'),
        c('hist', 'rolling 8 turns · append', 'idle'),
        c('bp', 'breakpoint ▲ 6,112 tok', 'active'),
        c('new', 'turn 10 (uncached)', 'active'),
        c('dyn', 'ts · req_id', 'mutated'),
      ],
      'one breakpoint · after the stable prefix',
      'active',
    ),
    tools('v4.1 pin', 'locked'),
    model('cache WRITE 1.25x', 'active'),
    cache('bp@6,112 · warm', 'hit'),
    req('turn 10 payload', 'active'),
    ledger(ledgerRows('7,640 tok (1.25x)', '0 tok', '+7,640', 'ttl 300s set'), 'first write only', 'active'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-model-cache': { state: 'active' },
    'e-model-ledger': { state: 'active' },
    'e-ledger-cache': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-wr', 'write 1.25x', 620, 232, 'write', 'moving')],
    callout(
      40,
      356,
      'Declare ONE explicit breakpoint after the stable prefix.\nThe write costs ~1.25x once; every later turn reuses it.\nTwo breakpoints would split the prefix into two bills.',
      'info',
    ),
  );
}

function s5(): SceneSpec {
  const nodes = [
    pwin(
      [
        c('sys', '2,012 tok', 'locked'),
        c('defs', '1,214 tok', 'locked'),
        c('hist', 'rolling 8 turns · append', 'idle'),
        c('bp', 'breakpoint ▲ 6,112 tok', 'hit'),
        c('new', 'turn 11 (uncached 741 tok)', 'active'),
        c('dyn', 'ts · req_id', 'mutated'),
      ],
      '6,112 tok cached at 0.1x · tail billed 1.0x',
      'hit',
    ),
    tools('v4.1 pin', 'locked'),
    model('cache READ 0.1x', 'hit'),
    cache('warm · ttl 300s counting down', 'hit'),
    req('turn 11 payload', 'active'),
    ledger(ledgerRows('7,640 once', '732/turn (0.1x)', '−0.028 per turn', 'ttl refreshes on hit'), 'amortized', 'hit'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-model-cache': { state: 'active' },
    'e-ledger-cache': { state: 'active' },
    'e-pwin-model': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-hit', 'cache read 0.1x', 620, 200, 'read', 'done')],
    callout(
      40,
      356,
      'Cached prefix reads bill at ~0.1x — 90% cheaper,\nand they skip most of the prefill, so latency drops too.\nThe 300s TTL keeps the block warm between turns.',
      'ok',
    ),
  );
}

function s6(): SceneSpec {
  const nodes = [
    pwin(
      [
        c('sys', 'policy preamble v9', 'locked'),
        c('defs', 'refund_lookup v4.2 ▲SPACED', 'conflict'),
        c('hist', 'rolling 8 turns', 'idle'),
        c('bp', 'breakpoint moved', 'conflict'),
        c('new', 'turn 12', 'active'),
        c('dyn', 'ts · req_id', 'mutated'),
      ],
      'one byte changed INSIDE the cached prefix',
      'conflict',
    ),
    tools('v4.1 → v4.2 deployed', 'mutated'),
    model('MISS · re-prefill 9,610', 'conflict'),
    cache('invalidated at the change point', 'conflict'),
    req('turn 12 payload', 'active'),
    ledger(ledgerRows('45,750 storm', '0 tok', '+0.052', 'ttl reset'), 'breakpoint busted', 'conflict'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-tools-pwin': { state: 'conflict' },
    'e-model-cache': { state: 'conflict' },
    'e-ledger-cache': { state: 'conflict' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-bust', 'prefix changed', 620, 56, 'flush', 'blocked')],
    callout(
      40,
      356,
      'A new tool version was inserted in the system block at turn 12.\nEverything after the changed byte stops matching.\nEvery breakpoint — hosted or self-hosted — busts at once.',
      'warn',
    ),
  );
}

function s7(): SceneSpec {
  const nodes = [
    pwin(
      [
        c('sys', 'policy preamble v9', 'locked'),
        c('defs', 'v4.2 (1,231 tok)', 'conflict'),
        c('hist', 'rolling 8 turns', 'idle'),
        c('bp', 'new bp @ 6,131', 'mutated'),
        c('w1', 'write #1', 'spill'),
        c('w2', 'write #2', 'spill'),
        c('w5', '… write #5', 'spill'),
        c('new', 'turn 16', 'active'),
        c('dyn', 'ts · req_id', 'mutated'),
      ],
      're-warm: 5 writes at 1.25x before the first hit',
      'spill',
    ),
    tools('v4.2 unpinned', 'conflict'),
    model('MISS ×5 → HIT at turn 16', 'conflict'),
    cache('rewarming · churn', 'spill'),
    req('turns 12–16', 'active'),
    ledger(ledgerRows('45,750 (5×)', '741 finally', '+0.061 wasted', 'pin versions'), 'storm cost', 'conflict'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-pwin-model': { state: 'conflict' },
    'e-model-cache': { state: 'conflict' },
    'e-model-ledger': { state: 'conflict' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-storm', 'WRITE ×5', 620, 232, 'flush', 'moving')],
    callout(
      40,
      356,
      'The storm costs ~5 write passes before the cache re-warms.\nCheap fix: pin tool schema versions for the whole session.\nDeploy a new version → roll it into a NEW session id.',
      'error',
    ),
  );
}

function s8(): SceneSpec {
  const nodes = [
    pwin(
      [
        c('sys', 'policy preamble v9', 'locked'),
        c('defs', 'v4.1 (1,214 tok)', 'locked'),
        c('bp', 'breakpoint ▲ 6,112 tok', 'hit'),
        c('fan', '5 parallel subtasks', 'active'),
        c('k1', 'subtask 1 tail', 'active'),
        c('k2', 'subtask 2 tail', 'active'),
        c('k5', '…subtask 5 tail', 'active'),
        c('dyn', 'per-call req_id', 'mutated'),
      ],
      'one warm prefix · five cheap reads',
      'hit',
    ),
    tools('v4.1 pin', 'locked'),
    model('5 × READ 0.1x', 'hit'),
    cache('warm · 5 hits', 'hit'),
    req('fan-out map', 'active'),
    ledger(ledgerRows('shared 7,640', '5 × 732 = 3,660', '−0.037 vs serial', 'ttl refreshed ×5'), 'parallel reuse', 'hit'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-req-model': { state: 'active' },
    'e-model-cache': { state: 'active' },
    'e-ledger-cache': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [
      tok('t-k1', 'sub 1', 620, 200, 'read', 'moving'),
      tok('t-k2', 'sub 5', 668, 214, 'read', 'moving'),
    ],
    callout(
      40,
      356,
      'A fan-out of 5 subtasks reads the SAME warm prefix.\nFive cache reads bill 3,660 tok instead of 45,750.\nParallelism is cheapest when the prefix is already warm.',
      'ok',
    ),
  );
}

function s9(): SceneSpec {
  const nodes = [
    pwin(
      [
        c('sys', 'policy preamble v9', 'locked'),
        c('defs', 'v4.1 (1,214 tok)', 'locked'),
        c('bp', 'breakpoint ▲ 6,112 tok', 'dead'),
        c('idle', 'session idle 9 h', 'dead'),
        c('wake', 'cron: warm-up call', 'spill'),
        c('dyn', 'ts · req_id', 'mutated'),
      ],
      'ttl 300s expired long ago',
      'dead',
    ),
    tools('v4.1 pin', 'idle'),
    model('cold prefill 9,150', 'active'),
    cache('EXPIRED · nothing to reuse', 'dead'),
    req('nightly warm-up', 'idle'),
    ledger(ledgerRows('7,640', '0 · no turns came', '+0.019 wasted', 'ttl 300s'), 'dead session', 'conflict'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-pwin-model': { state: 'conflict' },
    'e-model-cache': { state: 'conflict' },
    'e-ledger-cache': { state: 'dashed' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-exp', 'ttl expired', 620, 250, 'flush', 'blocked')],
    callout(
      40,
      356,
      'Overnight the 300s TTL lapsed and the block was evicted.\nThe nightly "warm-up" paid a full write for a dead session.\nWarm the cache on real traffic, not on a guess.',
      'warn',
    ),
  );
}

function s10(): SceneSpec {
  const nodes = [
    pwin(
      [
        c('sys', 'stable', 'locked'),
        c('defs', 'pinned v4.1', 'locked'),
        c('hist', 'append-only', 'hit'),
        c('bp', 'bp = 1', 'hit'),
        c('tail', 'dynamic tail', 'mutated'),
        c('ttl', 'ttl 300s · real traffic', 'active'),
      ],
      'ledger: 12 turns · 21,480 tok paid (base 214,000)',
      'hit',
    ),
    tools('v4.1 pinned', 'locked'),
    model('READ 0.1x steady', 'hit'),
    cache('warm · 11 hits / 12 turns', 'hit'),
    req('turn 12', 'active'),
    ledger(
      [
        c('block', 'size · mult', 'idle'),
        c('prefix', '6,112 · 0.1x read', 'hit'),
        c('write', '6,112 · 1.25x once', 'active'),
        c('tail', '741 · 1.0x', 'mutated'),
        c('saving', '−0.24 USD', 'hit'),
      ],
      'cache ledger · session close',
      'hit',
    ),
  ];
  const edges = patchMany(baseEdges(), {
    'e-model-cache': { state: 'active' },
    'e-model-ledger': { state: 'active' },
    'e-ledger-cache': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-read12', 'cache read', 620, 200, 'read', 'done')],
    callout(
      40,
      356,
      'Ledger: one 1.25x write, eleven 0.1x reads, tails at 1.0x.\nBillable tokens fell 214,000 → 21,480 for the same 12 turns.\nEvery saving traces back to a byte-stable prefix.',
      'ok',
    ),
  );
}

function s11(): SceneSpec {
  const nodes = [
    pwin(
      [
        c('chk1', 'stable prefix first', 'locked'),
        c('chk2', 'dynamic fields LAST', 'mutated'),
        c('chk3', 'one breakpoint only', 'active'),
        c('chk4', 'append turns · no edits', 'hit'),
        c('chk5', 'pin tool versions', 'locked'),
        c('chk6', 'respect the TTL', 'active'),
        c('chk7', 'fan-out on warm prefix', 'hit'),
      ],
      'checklist · paste it in the agent template',
      'active',
    ),
    tools('v-gated per session', 'locked'),
    model('0.1x reads', 'hit'),
    cache('warm by design', 'hit'),
    req('next session', 'active'),
    ledger(
      [
        c('metric', 'target', 'idle'),
        c('hitratio', '≥ 0.9 after warm-up', 'hit'),
        c('storms', '0 mid-session', 'active'),
        c('wasted', 'no idle warm-ups', 'mutated'),
      ],
      'review weekly',
      'active',
    ),
  ];
  const edges = patchMany(baseEdges(), {
    'e-pwin-model': { state: 'active' },
    'e-model-cache': { state: 'active' },
    'e-ledger-cache': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-next', 'turn 1', 620, 60, 'query', 'moving')],
    callout(
      40,
      356,
      'Stable prefix. One breakpoint. Pin versions.\nAppend-only history. Mind the TTL.\nWarm the cache where real traffic will land on it.',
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
    default:
      return s11();
  }
};

export const removedNodeIdsByStep: RemovedNodeIdsByStep = {};

// ---------- step metadata ----------

type StepMeta = Omit<DiagramStep, 'scene'>;

const META: StepMeta[] = [
  {
    id: 'pce-01',
    beat: 'problem',
    label: 'Dynamic header at the top',
    description:
      'The agent serializes a dynamic header (timestamp, request id) above the system block. Those first bytes differ every turn, so the provider can never match a cached prefix and every turn pays a cold prefill.',
    codeRef: { snippetId: 'trace-turns', highlightLines: [1, 2, 3] },
    metrics: { tokensIn: 8400, estCostUsd: 0.034, latencyMs: 2200 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Hosted prompt caching matches a prefix byte-for-byte from the first token, so volatile fields must never lead the request.',
        sourceId: 'anthropic-prompt-caching',
      },
    ],
  },
  {
    id: 'pce-02',
    beat: 'problem',
    label: 'Full price on every turn',
    description:
      'Nine turns of the same 6.1k-token policy preamble are billed nine times: the cumulative paid-token bar only grows, and no cache write is ever amortized.',
    codeRef: { snippetId: 'trace-turns', highlightLines: [4] },
    metrics: { tokensIn: 9610, cacheHits: 0, estCostUsd: 0.039, latencyMs: 2400 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Self-hosted engines cache by hashed block and evict with LRU; a prefix that never repeats is simply never resident.',
        sourceId: 'vllm-prefix-caching',
      },
    ],
  },
  {
    id: 'pce-03',
    beat: 'technique',
    label: 'Append-only layout',
    description:
      'Rebuild the request as system block | tool definitions | rolling turns | the new turn, and move every volatile field to the very end. The prefix now repeats byte-for-byte across turns.',
    codeRef: { snippetId: 'request-layout', highlightLines: [2, 3, 4, 5, 12] },
    metrics: { tokensIn: 120, latencyMs: 100 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Ordering is a caching decision: put cacheable blocks first and declare breakpoints only after content that never changes.',
        sourceId: 'anthropic-context-engineering',
      },
    ],
  },
  {
    id: 'pce-04',
    beat: 'technique',
    label: 'One explicit breakpoint',
    description:
      'Declare a single cache breakpoint immediately after the stable prefix. The first turn pays an explicit write (~1.25x, 7,640 billable tokens); every later turn reuses that block instead of re-billing 6,112 tokens.',
    codeRef: { snippetId: 'cache-policy', highlightLines: [6, 7, 8] },
    metrics: { tokensIn: 7640, cacheHits: 0, estCostUsd: 0.011, latencyMs: 2100 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Explicit cache control marks the cacheable block and its TTL; multiple breakpoints fragment one prefix into several billed blocks.',
        sourceId: 'gemini-context-caching',
      },
    ],
  },
  {
    id: 'pce-05',
    beat: 'insight',
    label: 'Reads at 0.1x, writes at 1.25x',
    description:
      'Steady state: cached prefix reads bill at ~0.1x, so billable tokens fall by 6,100 and cost by about 0.028 USD per turn while the uncached tail still bills at 1.0x. A 300s TTL keeps the block warm between turns.',
    codeRef: { snippetId: 'cache-policy', highlightLines: [13, 16, 17] },
    metrics: { tokensIn: -6100, cacheHits: 1, estCostUsd: -0.028, latencyMs: -1100 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Radix-tree prefix reuse in SGLang skips most prefill compute on repeat prefixes — the same discount shows up as lower TTFT.',
        sourceId: 'sglang',
      },
    ],
  },
  {
    id: 'pce-06',
    beat: 'insight',
    label: 'A mid-prefix edit busts it',
    description:
      'A tool schema upgraded to v4.2 inside the system block at turn 12 changes one byte in the middle of the cached prefix. Everything after the change point stops matching and all breakpoints are busted at once.',
    codeRef: { snippetId: 'request-layout', highlightLines: [6] },
    metrics: { tokensIn: 9610, cacheHits: 0, estCostUsd: 0.052, latencyMs: 1800 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Any edit inside the cached prefix invalidates from the change point forward; hosts document caching as strictly prefix-based.',
        sourceId: 'anthropic-prompt-caching',
      },
      {
        runtime: 'agent-runtime',
        summary:
          'Agent runtimes rebuild tool lists per node; freeze the serialized tool schema (and its version) in session state so it stops drifting.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'pce-07',
    beat: 'insight',
    label: 'The 5x write storm',
    description:
      'Re-warming costs roughly five 1.25x write passes (45,750 tokens) before the first cheap hit. Pin tool versions per session and ship version changes into a new session id instead of busting a live one.',
    codeRef: { snippetId: 'trace-turns', highlightLines: [9, 10] },
    metrics: { tokensIn: 38200, cacheHits: 0, estCostUsd: 0.061, latencyMs: 3600, retries: 1 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Block-hash invalidation is per-prefix: one changed token marks every following block stale, and the re-prefill is charged to that request.',
        sourceId: 'vllm-prefix-caching',
      },
    ],
  },
  {
    id: 'pce-08',
    beat: 'case',
    label: 'Fan-out on one warm prefix',
    description:
      'Five subtasks are dispatched in parallel over the same warm prefix. Five cache reads bill 3,660 tokens instead of 45,750, so the marginal cost of each extra branch is only its own tail.',
    codeRef: { snippetId: 'trace-turns', highlightLines: [11, 12] },
    metrics: { toolCalls: 5, cacheHits: 5, estCostUsd: -0.037, latencyMs: -2600 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'With model parallelism the same warm prefix is replayed across concurrent replicas, so fan-out is bounded by decode, not prefill.',
        sourceId: 'vllm-mp',
      },
    ],
  },
  {
    id: 'pce-09',
    beat: 'case',
    label: 'TTL expiry on an idle session',
    description:
      'The session idles overnight and the 300s TTL lapses. A nightly warm-up call pays a full 7,640-token write for a session that never returns — cache spend with zero downstream reuse.',
    codeRef: { snippetId: 'trace-turns', highlightLines: [13, 14] },
    metrics: { toolCalls: 1, tokensIn: 7640, cacheHits: 0, estCostUsd: 0.019, latencyMs: 2100, retries: 1 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Cache blocks expire on a TTL unless refreshed by traffic; explicit caching therefore needs a warm-up policy tied to real request arrival.',
        sourceId: 'gemini-context-caching',
      },
    ],
  },
  {
    id: 'pce-10',
    beat: 'recap',
    label: 'The cache ledger',
    description:
      'Ledger for twelve turns: one 1.25x write on 6,112 tokens, eleven 0.1x reads, dynamic tails at 1.0x. Billable tokens fall from 214,000 to 21,480 — a saving of about 0.24 USD for identical answers.',
    codeRef: { snippetId: 'ledger-table', highlightLines: [2, 3, 4, 5] },
    metrics: { cacheHits: 11, tokensIn: -6100, estCostUsd: -0.24, latencyMs: -9000 },
  },
  {
    id: 'pce-11',
    beat: 'recap',
    label: 'Cache economy checklist',
    description:
      'The checklist: stable prefix first, dynamic fields last, exactly one breakpoint, append-only history, pinned tool versions, TTL-aware warm-up, fan-out on a warm prefix.',
    codeRef: { snippetId: 'checklist', highlightLines: [2, 3, 4, 5, 6, 7] },
    metrics: {},
  },
];

// ---------- snippets ----------

const snippets: Lesson['snippets'] = {
  'request-layout': {
    lang: 'json',
    title: 'Request payload (append-only, 1 breakpoint)',
    code: `{
  "system": [
    {"type": "text", "text": "<policy preamble v9, byte-stable>"},
    {"cache_control": {"type": "ephemeral", "ttl": "300s"}}
  ],
  "tools": [{"name": "refund_lookup", "version": "4.1"}],
  "messages": [
    {"role": "user", "content": "turn 1 …"},
    {"role": "assistant", "content": "turn 1 reply …"},
    {"role": "user", "content": "turn 10 …"}
  ],
  "dynamic_tail": {"ts": "2026-12-31T09:14:22Z", "req_id": "c7f2a1"}
}`,
  },
  'cache-policy': {
    lang: 'yaml',
    title: 'Prompt cache policy',
    code: `prompt_cache:
  layout: append_only
  stable_prefix:
    - system_policy
    - tool_definitions
  breakpoint:
    after: stable_prefix
    count: 1
  dynamic_tail:
    - request_timestamp
    - request_id
    - user_turn
  ttl_seconds: 300
  pin_tool_versions_per_session: true
billing:
  cache_write_multiplier: 1.25
  cache_read_multiplier: 0.1`,
  },
  'trace-turns': {
    lang: 'text',
    title: 'Billing trace: naive → append-only → version bump',
    code: `# naive layout: dynamic header first
→ turn 1  MISS · WRITE 1.25x · paid 9,150
→ turn 2  MISS · full price 8,940   (header differs → no prefix match)
→ turn 9  MISS · full price 9,610   · cumulative paid 81,300 tok
# append-only layout + one breakpoint
→ turn 1  MISS · WRITE 1.25x · paid 9,150
→ turn 2  HIT  · READ 0.10x · paid   732
→ turn 9  HIT  · READ 0.10x · paid   741   · cumulative 21,480 tok
# version bump inside the prefix
→ turns 10-14  WRITE storm ×5 · paid 45,750
# fan-out of 5 subtasks on one warm prefix
→ 5 × READ 0.10x · paid 3,660
# idle overnight
:: ttl 300s expired → warm-up WRITE on a dead session`,
  },
  'ledger-table': {
    lang: 'text',
    title: 'Cache ledger (12-turn session)',
    code: `block          size     billed   multiplier   note
stable prefix  6,112     write    1.25x        turn 1 only
stable prefix  6,112     read     0.10x        turns 2-12 (11 hits)
rolling turns  ~1,800    full     1.00x        tail after the breakpoint
dynamic tail   ~40       full     1.00x        never cached, never earlier
session total  21,480 tok paid vs 214,000 baseline`,
  },
  checklist: {
    lang: 'text',
    title: 'Cache economy checklist',
    code: `PROMPT CACHE CHECKLIST
1. Dynamic fields (ts, req_id, counters) go LAST, after everything cacheable.
2. Declare exactly one breakpoint, immediately after the stable prefix.
3. Pin tool schema versions per session; a deploy starts a new session.
4. Append turns — never edit history inside the cached prefix.
5. Respect the TTL: warm the cache where real traffic will land.
6. Fan out on a warm prefix: extra branches cost only their tail.
7. Read the ledger weekly: hit ratio, write storms, wasted warm-ups.`,
  },
};

// ---------- lesson export ----------

export const lesson: Lesson = {
  id: 'prompt-cache-economy',
  title: 'Prompt Cache Economy Across Turns',
  minutes: 12,
  difficulty: 'intermediate',
  blurb:
    'Breakpoints, TTLs, and the append-only discipline that pays them.',
  prereqs: ['context-compaction'],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [
    source('anthropic-prompt-caching'),
    source('gemini-context-caching'),
    source('vllm-prefix-caching'),
    source('vllm-mp'),
    source('sglang'),
    source('anthropic-context-engineering'),
    source('langgraph-memory'),
  ],
  checkpointQuestion: {
    prompt:
      'A multi-turn agent sends a 6k-token system block plus a timestamped header on every turn, and the provider cache never hits. What is the highest-value first fix?',
    options: [
      'Add a cache breakpoint at the end of the longest turn',
      'Move the timestamp and request id to the end of the payload and put one breakpoint after the stable prefix',
      'Send the system block twice so the provider has two chances to cache it',
      'Disable caching and rely on a shorter context window',
    ],
    correctIndex: 1,
    explanation:
      'Caching is prefix-based: the match must start at the first byte. Volatile fields belong in the tail so the stable prefix repeats, and one explicit breakpoint lets a single 1.25x write amortize across 0.1x reads.',
  },
};
