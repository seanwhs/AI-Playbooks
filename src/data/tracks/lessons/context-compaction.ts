// Exemplar lesson: context-compaction — "Context Compaction & Pinned State".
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

function ctx(cells: SceneCell[], sublabel: string, state?: NodeState): SceneNode {
  return node('ctx-main', 'context-window', 'Context Window', 24, 24, 520, 320, {
    sublabel,
    state,
    cells,
  });
}

function model(state?: NodeState): SceneNode {
  return node('model', 'router', 'Model API', 600, 36, 210, 60, {
    sublabel: 'long-context tier',
    state,
  });
}

function cache(sublabel: string, state?: NodeState): SceneNode {
  return node('cache', 'cache', 'Prefix Cache', 600, 132, 210, 60, { sublabel, state });
}

function summarizer(state?: NodeState): SceneNode {
  return node('summarizer', 'tool', 'Summarizer', 600, 228, 210, 60, {
    sublabel: 'bounded · 380 tok out',
    state,
  });
}

function retriever(state?: NodeState): SceneNode {
  return node('retriever', 'retriever', 'KB Retriever', 600, 324, 210, 60, {
    sublabel: 'verbatim anchors',
    state,
  });
}

// ---------- cells ----------

const m = (i: number, val: string, state?: NodeState): SceneCell => cell(`m${i}`, val, state);

const M1 = 'delivery date?';
const M2 = 'warranty void?';
const M3 = 'asked for refund';
const M4 = 'order #A-2291';
const M5 = 'refund policy?';
const M6 = 'agent: escalated';
const M7 = 'form sent';
const M8 = 'doc upload';
const M9 = 'refund status?';

function baseCells(): SceneCell[] {
  return [cell('sys', 'pinned'), cell('tools', 'refund-suite')];
}

// ---------- edges ----------

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-ctx-model', 'ctx-main', 'model', 'prompt-flow'),
    edge('e-model-cache', 'model', 'cache', 'checkpoint', { label: 'usage' }),
    edge('e-ctx-sum', 'ctx-main', 'summarizer', 'prompt-flow', { label: 'summarize' }),
    edge('e-model-retr', 'model', 'retriever', 'retrieval', { label: 'fetch' }),
    edge('e-retr-ctx', 'retriever', 'ctx-main', 'citation', { label: 'verbatim' }),
  ];
}

// ---------- per-step scenes ----------

function s1(): SceneSpec {
  const nodes = [
    ctx([...baseCells(), m(1, M1), m(2, M2), m(3, M3), m(4, M4), m(5, M5), m(6, M6), m(7, M7), m(8, M8)], '26.1k / 32k tok · 81%'),
    model('active'),
    cache('cold', 'idle'),
    summarizer('idle'),
    retriever('idle'),
  ];
  const edges = patch(baseEdges(), 'e-ctx-model', { state: 'active' });
  return scene(
    nodes,
    edges,
    [tok('t-turn9', 'turn 9', 556, 152, 'query', 'moving')],
    callout(
      40,
      356,
      'Turn 9 arrives.\nContext is at 81% and there is no budget policy.\nEverything rides on one ever-growing prompt.',
      'warn',
    ),
  );
}

function s2(): SceneSpec {
  const nodes = [
    ctx(
      [...baseCells(), m(2, M2), m(3, M3), m(4, M4), m(5, M5), m(6, M6), m(7, M7), m(8, M8), m(9, 'overflow → 400', 'spill')],
      '31.9k / 32k tok · 99%',
    ),
    model('conflict'),
    cache('cold', 'idle'),
    summarizer('idle'),
    retriever('idle'),
  ];
  const edges = patch(baseEdges(), 'e-ctx-model', { state: 'conflict' });
  return scene(
    nodes,
    edges,
    [tok('t-reject', '400', 566, 152, 'flush', 'blocked')],
    callout(
      40,
      356,
      "400 context_length_exceeded.\nThe provider rejects the request before generation.\nThe unmodified retry fails identically.",
      'error',
    ),
  );
}

function s3(): SceneSpec {
  const cells = [
    cell('sys', 'pinned · 2.0k', 'locked'),
    cell('tools', 'pinned · 1.2k', 'locked'),
    m(2, M2),
    m(3, M3),
    m(4, M4),
    m(5, M5),
    m(6, M6),
    m(7, M7),
    m(8, M8),
    m(9, 'rolling window'),
  ];
  const nodes = [ctx(cells, 'budget: pinned 2.0k · rolling 24k · scratch 4k'), model(), cache('cold'), summarizer(), retriever()];
  return scene(
    nodes,
    baseEdges(),
    [],
    callout(
      40,
      356,
      'Split the window: pinned prefix · rolling turns · scratch.\nCompaction triggers at 80%, not at the cliff.',
      'info',
    ),
  );
}

function s4(): SceneSpec {
  const cells = [
    cell('sys', 'pinned · 2.0k', 'locked'),
    cell('tools', 'pinned · 1.2k', 'locked'),
    cell('sum#1', 'evicted m1–m3 → gist', 'active'),
    m(4, M4),
    m(5, M5),
    m(6, M6),
    m(7, M7),
    m(8, M8),
    m(9, M9),
  ];
  const nodes = [
    ctx(cells, '22.9k / 32k tok · 71%'),
    model(),
    cache('cold'),
    summarizer('active'),
    retriever('idle'),
  ];
  const edges = patch(baseEdges(), 'e-ctx-sum', { state: 'active' });
  return scene(
    nodes,
    edges,
    [tok('t-evict', 'evict ×3', 556, 210, 'flush', 'moving')],
    callout(
      40,
      356,
      'Sliding window evicts m1–m3 (−6.2k tok).\nSafe only because the span is recoverable — next step.',
      'info',
    ),
  );
}

function s5(): SceneSpec {
  const cells = [
    cell('sys', 'pinned · 2.0k', 'locked'),
    cell('tools', 'pinned · 1.2k', 'locked'),
    cell('sum#1', 'intent · constraints · decisions', 'mutated'),
    m(4, M4),
    m(5, M5),
    m(6, M6),
    m(7, M7),
    m(8, M8),
    m(9, M9),
  ];
  const nodes = [ctx(cells, '23.3k / 32k tok · 72%'), model(), cache('cold'), summarizer('active'), retriever()];
  const edges = patch(baseEdges(), 'e-ctx-sum', { state: 'active' });
  return scene(
    nodes,
    edges,
    [tok('t-sum', 'summary', 566, 262, 'write', 'moving')],
    callout(
      40,
      356,
      'One summarizer call compresses the evicted span.\nIt records intent, constraints, decisions — navigation only.',
      'info',
    ),
  );
}

function s6(): SceneSpec {
  const cells = [
    cell('sys', 'pinned · 2.0k', 'locked'),
    cell('tools', 'pinned · 1.2k', 'locked'),
    cell('sum#1', 'intent · constraints · decisions', 'mutated'),
    m(4, M4),
    m(5, M5),
    m(6, M6),
    m(7, M7),
    m(8, M8),
    m(9, M9),
  ];
  const nodes = [ctx(cells, '23.3k / 32k tok · cache 6.4k'), model('active'), cache('6.4k tok cached', 'hit'), summarizer(), retriever()];
  const edges = patch(baseEdges(), 'e-model-cache', { state: 'active' });
  return scene(
    nodes,
    edges,
    [tok('t-hit', 'cache read', 700, 104, 'read', 'done')],
    callout(
      40,
      356,
      'Pinned prefix repeats byte-for-byte → cache hit.\nCached reads are billed at a steep discount.',
      'ok',
    ),
  );
}

function s7(): SceneSpec {
  const cells = [
    cell('sys', 'pinned · 2.0k', 'locked'),
    cell('tools', 'pinned · 1.2k', 'locked'),
    cell('sum#1', 'intent · constraints · decisions', 'mutated'),
    m(4, 'evicted mid-loop', 'dead'),
    m(5, M5),
    m(6, M6),
    m(7, M7),
    m(8, M8),
    m(9, M9),
  ];
  const nodes = [ctx(cells, '18.7k / 32k tok · cache invalid'), model('conflict'), cache('invalidated', 'conflict'), summarizer(), retriever()];
  const edges = patch(baseEdges(), 'e-model-cache', { state: 'conflict' });
  return scene(
    nodes,
    edges,
    [tok('t-inval', 'recompute', 700, 104, 'flush', 'blocked')],
    callout(
      40,
      356,
      'Evicting from the middle invalidates every cached block after it.\nEvict from the front; append at the back.',
      'warn',
    ),
  );
}

function s8(): SceneSpec {
  const cells = [
    cell('sys', 'pinned · 2.0k', 'locked'),
    cell('tools', 'pinned · 1.2k', 'locked'),
    cell('sum#1', '…customer denied refund', 'conflict'),
    m(5, M5),
    m(6, M6),
    m(7, M7),
    m(8, M8),
    m(9, M9),
  ];
  const nodes = [ctx(cells, '19.1k / 32k tok'), model('conflict'), cache('stale'), summarizer(), retriever('idle')];
  const edges = patch(baseEdges(), 'e-retr-ctx', { state: 'dashed' });
  return scene(
    nodes,
    edges,
    [tok('t-drift', 'drift?', 566, 262, 'write', 'blocked')],
    callout(
      40,
      356,
      "The summary now says the customer 'denied' a refund.\nThey requested one. Drifted prose became fact.",
      'error',
    ),
  );
}

function s9(): SceneSpec {
  const cells = [
    cell('sys', 'pinned · 2.0k', 'locked'),
    cell('tools', 'pinned · 1.2k', 'locked'),
    cell('facts', 'A-2291 · refund requested · warranty void', 'locked'),
    cell('sum#1', 'navigation only', 'idle'),
    m(5, M5),
    m(6, M6),
    m(7, M7),
    m(8, M8),
    m(9, M9),
  ];
  const nodes = [ctx(cells, '20.3k / 32k tok · anchored'), model('active'), cache('stale'), summarizer(), retriever('active')];
  const edges = patchMany(baseEdges(), { 'e-model-retr': {state: 'active'}, 'e-retr-ctx': {state: 'active'} });
  return scene(
    nodes,
    edges,
    [tok('t-anchor', 'fetch', 700, 356, 'read', 'moving')],
    callout(
      40,
      356,
      'After every compaction, re-fetch the facts the answer must quote.\nSummaries navigate; verbatim anchors answer.',
      'warn',
    ),
  );
}

function s10(): SceneSpec {
  const cells = [
    cell('sys', 'pinned · 2.0k', 'locked'),
    cell('tools', 'pinned · 1.2k', 'locked'),
    cell('facts', 'A-2291 · refund requested · warranty void', 'locked'),
    cell('sum#2', 'gist v2 · verified', 'hit'),
    m(5, M5),
    m(6, M6),
    m(7, M7),
    m(8, M8),
    m(9, M9),
    cell('scratch', 'empty'),
  ];
  const nodes = [ctx(cells, '24.0k / 32k tok · cache warm'), model('active'), cache('8.1k tok cached', 'hit'), summarizer(), retriever()];
  const edges = patchMany(baseEdges(), { 'e-ctx-model': {state: 'active'}, 'e-model-cache': {state: 'active'} });
  return scene(
    nodes,
    edges,
    [tok('t-hit2', 'cache read', 700, 104, 'read', 'done')],
    callout(
      40,
      356,
      'Decision rule: pin the contract, roll the history,\ncompact at 80%, and never let a summary be the only copy of a fact.',
      'ok',
    ),
  );
}

function s11(): SceneSpec {
  return s10();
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
    id: 'cc-01',
    beat: 'problem',
    label: 'Turn 9 arrives',
    description:
      'Turn 9 arrives and the naive prompt keeps every message: the window climbs to 81% with no budget policy. Tokens and cost rise monotonically.',
    codeRef: { snippetId: 'trace-turn9', highlightLines: [1, 2] },
    metrics: { tokensIn: 2100, estCostUsd: 0.008, latencyMs: 1400 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Hosted APIs enforce a hard, provider-defined window over your entire serialized request; compaction must be enforced in app code before the call.',
        sourceId: 'anthropic-context-windows',
      },
    ],
  },
  {
    id: 'cc-02',
    beat: 'problem',
    label: 'Hard overflow',
    description:
      'The request blows past the provider window and is rejected before generation. An unmodified auto-retry burns latency and money and fails again.',
    codeRef: { snippetId: 'trace-turn9', highlightLines: [3, 4, 5] },
    metrics: { tokensIn: 1800, estCostUsd: 0.001, latencyMs: 2400, retries: 1 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Self-hosted serving hits the same wall in KV memory: PagedAttention pages KV blocks and can preempt or queue requests as memory runs out.',
        sourceId: 'pagedattention-paper',
      },
    ],
  },
  {
    id: 'cc-03',
    beat: 'technique',
    label: 'Draw the budget',
    description:
      'Introduce a budget: a byte-stable pinned prefix (system + tool definitions), a rolling window of recent turns, and a scratch region. Compaction triggers at 80%.',
    codeRef: { snippetId: 'budget-yaml', highlightLines: [1, 2, 3, 4, 5] },
    metrics: {},
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Providers reward byte-stable prefixes with cached reads — pin system + tool definitions first so the cacheable prefix never mutates.',
        sourceId: 'anthropic-prompt-caching',
      },
      {
        runtime: 'agent-runtime',
        summary:
          'Graph runtimes make the window explicit state: LangGraph threads checkpoint message lists you can trim or summarize between steps.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'cc-04',
    beat: 'technique',
    label: 'Evict the tail',
    description:
      'The sliding window evicts the oldest three turns from the front and the window drops 6.2k tokens. Eviction is safe only because the span is recoverable.',
    codeRef: { snippetId: 'budget-yaml', highlightLines: [9, 10, 11, 12] },
    metrics: { tokensIn: -6200, latencyMs: 300 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Sliding-window eviction maps to message-state reducers: remove from the front of the checkpointed list, then persist the trimmed state.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'cc-05',
    beat: 'technique',
    label: 'Summarize what left',
    description:
      'A summarizer condenses the evicted span into a small structured summary — intent, constraints, decisions. It costs one extra LLM call.',
    codeRef: { snippetId: 'summarize-prompt', highlightLines: [1, 2, 3] },
    metrics: { tokensIn: 380, toolCalls: 1, estCostUsd: 0.006, latencyMs: 900 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Summaries are navigation, not ground truth: context-engineering guidance keeps compaction outputs small and structured.',
        sourceId: 'anthropic-context-engineering',
      },
    ],
  },
  {
    id: 'cc-06',
    beat: 'insight',
    label: 'Prefix caching pays rent',
    description:
      'The pinned prefix plus summary now repeat byte-for-byte each turn, so the provider prefix cache serves them at a steep discount.',
    codeRef: { snippetId: 'trace-turn9', highlightLines: [12] },
    metrics: { cacheHits: 1, estCostUsd: -0.009, latencyMs: -400 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Cache writes cost extra once, then cached prefix reads are billed at a steep discount on every subsequent turn.',
        sourceId: 'anthropic-prompt-caching',
      },
    ],
  },
  {
    id: 'cc-07',
    beat: 'insight',
    label: 'Mid-eviction breaks the cache',
    description:
      'Evicting from the middle invalidates every cached block after the change point and forces a full re-prefill. Append-only, evict-from-front keeps the cache warm.',
    codeRef: { snippetId: 'budget-yaml', highlightLines: [12] },
    metrics: { tokensIn: 4100, estCostUsd: 0.012, latencyMs: 600 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'vLLM hashes prefix blocks: a change anywhere invalidates every block after it — exactly the failure shown here.',
        sourceId: 'vllm-prefix-caching',
      },
    ],
  },
  {
    id: 'cc-08',
    beat: 'case',
    label: 'Summary drift',
    description:
      'The summary silently drifted: it now says the customer denied a refund when they requested one. Compacted prose became "fact" and groundedness collapses.',
    codeRef: { snippetId: 'trace-turn9', highlightLines: [8, 9] },
    metrics: { tokensIn: 900, estCostUsd: 0.004, latencyMs: 1500 },
  },
  {
    id: 'cc-09',
    beat: 'case',
    label: 'Re-ground on verbatim anchors',
    description:
      'Re-ground after compaction: the retriever re-fetches the facts the answer must quote as verbatim, pinned anchors. Summaries navigate; anchors answer.',
    codeRef: { snippetId: 'trace-turn9', highlightLines: [10, 11] },
    metrics: { toolCalls: 1, tokensIn: 900, estCostUsd: 0.002, latencyMs: 500 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Re-grounding after compaction is cheap when retrieval is a graph node — the checkpoint records exactly which spans were re-fetched.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'cc-10',
    beat: 'recap',
    label: 'Healthy steady state',
    description:
      'Steady state: pinned contract, verified summary, rolling turns, warm cache. Cost and latency settle below the naive baseline.',
    codeRef: { snippetId: 'budget-yaml', highlightLines: [15, 16, 17] },
    metrics: { cacheHits: 1, estCostUsd: -0.004, latencyMs: 800 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Explicit cache control lets you declare the pinned prefix and set TTLs; warm-cache turns skip re-billing the pinned block.',
        sourceId: 'gemini-context-caching',
      },
    ],
  },
  {
    id: 'cc-11',
    beat: 'recap',
    label: 'Compaction checklist',
    description:
      'The checklist that keeps compaction safe: budget caps, an 80% trigger, verbatim anchors after every compaction, and an append-only cacheable prefix.',
    codeRef: { snippetId: 'summarize-prompt', highlightLines: [3, 4, 5] },
    metrics: {},
  },
];

// ---------- snippets ----------

const snippets: Lesson['snippets'] = {
  'budget-yaml': {
    lang: 'yaml',
    title: 'Context budget policy',
    code: `context_budget:
  max_tokens: 32000
  pinned:
    - system_policy
    - tool_definitions
  rolling_window:
    keep_last_turns: 8
  scratchpad_tokens: 4000
compaction:
  trigger_utilization: 0.80
  strategy: summarize_evicted
  evict_from: front
summary:
  max_tokens: 380
  keep_verbatim:
    - order_ids
    - customer_constraints
  cite_original_spans: true`,
  },
  'summarize-prompt': {
    lang: 'text',
    title: 'Compaction summary prompt (v3)',
    code: `You compress EVICTED conversation spans into a navigation summary.
Rules:
- Record intent, constraints, decisions, and open questions.
- NEVER paraphrase verbatim facts (ids, amounts, policies).
- Mark every fact you could not preserve as [VERIFY].
Output format:
<summary intent="…" constraints="…" decisions="…" open="…">
…
</summary>`,
  },
  'trace-turn9': {
    lang: 'text',
    title: 'Redacted trace: turn 9 → compact → regenerate',
    code: `→ POST /v1/messages (turn 9)
  system: 1,982 tok · tools: 1,214 tok · messages: 26,410 tok
← 400 context_length_exceeded (31,906 > est. window)
→ POST /v1/messages (retry, unmodified payload)
← 400 context_length_exceeded
:: budget policy loaded (pinned 2.0k · rolling 24k · scratch 4k)
:: evict m1–m3 (−6,200 tok) → summarizer
← summary#1 (371 tok) — "…customer denied refund"  [drift vs m2 verbatim]
:: verifier: citation span missing → groundedness 0.54
:: RE-GROUND: retriever fetch order#A-2291 facts (verbatim, 214 tok)
← summary#2 (348 tok) — verified against m1–m3 originals
:: prefix cache: warm 6,412 tok · est. cost −0.009
✓ POST /v1/messages (turn 9, compacted) — 200`,
  },
};

// ---------- lesson export ----------

export const lesson: Lesson = {
  id: 'context-compaction',
  title: 'Context Compaction & Pinned State',
  minutes: 14,
  difficulty: 'intermediate',
  blurb:
    'Overflow, budgets, summarization — and why evicting from the middle breaks your prefix cache.',
  prereqs: [],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [
    source('anthropic-context-windows'),
    source('anthropic-prompt-caching'),
    source('gemini-context-caching'),
    source('vllm-prefix-caching'),
    source('pagedattention-paper'),
    source('langgraph-memory'),
    source('anthropic-context-engineering'),
  ],
  checkpointQuestion: {
    prompt:
      'Your context hits 78% and the next user turn will not fit. What is the safest compaction order?',
    options: [
      'Evict from the middle so recent turns stay balanced',
      'Pin system + tool defs, evict oldest turns from the front, summarize evictions, re-fetch verbatim facts',
      'Truncate the system prompt first — it is the longest block',
      'Split the request across two model calls with no compaction',
    ],
    correctIndex: 1,
    explanation:
      'A byte-stable pinned prefix keeps prompt caches warm; front eviction preserves append-only structure; summaries navigate, but verbatim anchors must be re-fetched after compaction.',
  },
};
