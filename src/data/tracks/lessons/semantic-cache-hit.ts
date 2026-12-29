// Stub lesson (§7.2): semantic-cache-hit — "Semantic Cache Hits & Invalidation".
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
  return node('query', 'message', 'User Query', 24, 190, 160, 64, { sublabel: 'paraphrases', state });
}

function embed(state?: NodeState): SceneNode {
  return node('embed', 'tool', 'Embed Query', 240, 80, 190, 64, { sublabel: 'bge-large', state });
}

function cache(sublabel = 'cos ≥ 0.94', state?: NodeState): SceneNode {
  return node('cache', 'cache', 'Semantic Cache', 510, 60, 200, 64, { sublabel, state });
}

function model(state?: NodeState): SceneNode {
  return node('model', 'tool', 'Model API', 510, 180, 200, 64, { sublabel: 'full pipeline', state });
}

function answer(state?: NodeState): SceneNode {
  return node('answer', 'message', 'Answer', 770, 120, 180, 64, { state });
}

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-q-embed', 'query', 'embed', 'retrieval'),
    edge('e-embed-cache', 'embed', 'cache', 'retrieval', { label: 'lookup' }),
    edge('e-embed-model', 'embed', 'model', 'prompt-flow', { label: 'miss' }),
    edge('e-cache-answer', 'cache', 'answer', 'citation', { label: 'cached' }),
    edge('e-model-answer', 'model', 'answer', 'prompt-flow'),
  ];
}

function s1(): SceneSpec {
  return scene(
    [query('active'), embed('active'), cache('exact-key only', 'conflict'), model('active'), answer('active')],
    patchMany(baseEdges(), { 'e-embed-model': { state: 'active' }, 'e-model-answer': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      'The same question paraphrased 40 ways re-runs the full pipeline.\nExact-match caching never fires.',
      'warn',
    ),
  );
}

function s2(): SceneSpec {
  return scene(
    [query('active'), embed('active'), cache('string equality', 'conflict'), model('active'), answer('conflict')],
    patch(baseEdges(), 'e-embed-model', { state: 'active' }),
    [],
    callout(
      40,
      356,
      "'How do I reset my key?' vs 'reset api key how?' —\nstring equality misses; both embed to the same point.",
      'error',
    ),
  );
}

function s3(): SceneSpec {
  return scene(
    [query('active'), embed('active'), cache('cos 0.97 ✓', 'hit'), model('idle'), answer('hit')],
    patchMany(baseEdges(), { 'e-embed-cache': { state: 'active' }, 'e-cache-answer': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      'Embed the query; cosine ≥ 0.94 against a cached entry → serve it.\nStamp every entry with the KB version.',
      'info',
    ),
  );
}

function s4(): SceneSpec {
  return scene(
    [query('active'), embed('active'), cache('stale · v2.2', 'dead'), model('active'), answer()],
    patchMany(baseEdges(), { 'e-embed-model': { state: 'active' }, 'e-model-answer': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      'Similarity thresholds trade hit-rate for correctness.\nTTL + version stamps evict on KB change, not on timers alone.',
      'ok',
    ),
  );
}

function s5(): SceneSpec {
  return scene(
    [query(), embed('hit'), cache('v2.4 ✓', 'hit'), model('idle'), answer('hit')],
    patchMany(baseEdges(), { 'e-embed-cache': { state: 'active' }, 'e-cache-answer': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      'Decision rule: cache idempotent reads only, version-stamp entries,\nand invalidate on writes — never on vibes.',
      'ok',
    ),
  );
}

function s5case(): SceneSpec {
  return scene(
    [query('active'), embed('active'), cache('cos 0.95 · wrong intent', 'conflict'), model('idle'), answer('conflict')],
    patchMany(baseEdges(), { 'e-embed-cache': { state: 'active' }, 'e-cache-answer': { state: 'conflict' } }),
    [],
    callout(
      40,
      356,
      "cos 0.95 served an entry for a different question.\n'reset my key' is not 'revoke a compromised key' — a false hit.",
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
    id: 'sc-01',
    beat: 'problem',
    label: 'Exact-match misses',
    description:
      'The same question paraphrased forty ways re-runs the full pipeline. Exact-match caching never fires on natural language.',
    codeRef: { snippetId: 'trace-cache', highlightLines: [1, 2] },
    metrics: { tokensIn: 2600, estCostUsd: 0.012, latencyMs: 2400 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary: 'Prompt caching only fires on identical prefixes; paraphrases change the prefix and miss.',
        sourceId: 'gemini-context-caching',
      },
    ],
  },
  {
    id: 'sc-02',
    beat: 'problem',
    label: 'String equality loses',
    description:
      "'How do I reset my key?' and 'reset api key how?' miss on strings but embed to nearly the same point.",
    codeRef: { snippetId: 'trace-cache', highlightLines: [2, 4, 5] },
    metrics: { tokensIn: 1800, estCostUsd: 0.009, latencyMs: 1900 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary: 'KV-level prefix caching also keys on exact token prefixes — same blindness.',
        sourceId: 'vllm-prefix-caching',
      },
    ],
  },
  {
    id: 'sc-03',
    beat: 'technique',
    label: 'Embed, match, serve',
    description:
      'Embed the query; when cosine similarity clears 0.94 against a cached entry, serve it. Stamp every entry with the KB version.',
    codeRef: { snippetId: 'cache-yaml', highlightLines: [3, 4, 5, 6, 7, 8] },
    metrics: { cacheHits: 1, tokensIn: 80, estCostUsd: -0.01, latencyMs: -1500 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary: 'The cache decision is recorded in thread state, so hits and misses are auditable.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'sc-04',
    beat: 'insight',
    label: 'Stale entry, correct miss',
    description:
      'The KB shipped v2.4; the v2.3-stamped entry is purged and the pipeline recomputes. Thresholds trade hit-rate for correctness.',
    codeRef: { snippetId: 'trace-cache', highlightLines: [7, 8, 9] },
    metrics: { tokensIn: 700, estCostUsd: 0.003, latencyMs: 1200 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary: 'You own the embedding model and threshold; metadata filters gate stale vectors.',
        sourceId: 'qdrant-hybrid',
      },
    ],
  },
  {
    id: 'sc-05',
    beat: 'case',
    label: 'The false hit',
    description:
      "A threshold set too low served an answer to a different question — 'reset my key' is not 'revoke a compromised key'. Correctness incidents look exactly like savings.",
    codeRef: { snippetId: 'cache-yaml', highlightLines: [3, 4] },
    metrics: { cacheHits: 1, estCostUsd: -0.006, latencyMs: -1200 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary: 'Tune thresholds against eval slices, not vibes — measure the wrong-hit rate explicitly.',
        sourceId: 'qdrant-hybrid',
      },
    ],
  },
  {
    id: 'sc-06',
    beat: 'recap',
    label: 'Caching decision rule',
    description:
      'Cache idempotent reads only, version-stamp every entry, and invalidate on writes — never on vibes.',
    codeRef: { snippetId: 'cache-yaml', highlightLines: [9, 10, 11, 12] },
    metrics: {},
  },
];

const snippets: Lesson['snippets'] = {
  'cache-yaml': {
    lang: 'yaml',
    title: 'Semantic cache policy',
    code: `semantic_cache:
  enabled: true
  embedding: bge-large-en-v1.5
  similarity_threshold: 0.94
  top_k_candidates: 3
  entry:
    stamp_kb_version: true
    ttl_seconds: 86400
  invalidation:
    on_kb_write: purge_matching_tags
  scope:
    idempotent_reads_only: true`,
  },
  'trace-cache': {
    lang: 'text',
    title: 'Redacted trace: semantic cache hits',
    code: `→ "how do i reset my api key?"
:: exact-key MISS · embed → cos 0.97 vs entry #412 (KB v2.3 ✓)
← cached answer · 0.09s · $0.0000 (saved 1,780 tok)
→ "reset api key how?"
:: exact-key MISS · embed → cos 0.97 vs #412 → HIT
← cached answer · 0.08s
→ "what changed in rate limits?"   [KB v2.4 shipped]
:: entry #412 stamped v2.3 ≠ v2.4 → PURGE → recompute
← fresh answer · 2.3s · $0.0041`,
  },
};

export const lesson: Lesson = {
  id: 'semantic-cache-hit',
  title: 'Semantic Cache Hits & Invalidation',
  minutes: 6,
  difficulty: 'foundational',
  blurb: 'Embedding similarity, hit thresholds, and version-stamped invalidation.',
  stub: true,
  prereqs: [],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [
    source('gemini-context-caching'),
    source('vllm-prefix-caching'),
    source('qdrant-hybrid'),
    source('langgraph-memory'),
  ],
  checkpointQuestion: {
    prompt: 'A cached answer was stamped against KB v2.3, but v2.4 just shipped. What should happen on a cache hit?',
    options: [
      'Serve it — the similarity is still above threshold',
      'Purge the entry and recompute against the new KB version',
      'Serve it and append a disclaimer about possible staleness',
      'Lower the similarity threshold to catch newer entries',
    ],
    correctIndex: 1,
    explanation:
      'Version stamps exist so that KB writes invalidate cache entries. Similarity measures semantic closeness, not freshness.',
  },
};
