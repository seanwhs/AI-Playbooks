// Exemplar lesson: semantic-cache-hit — "Semantic Cache Hits & Invalidation".
// Deterministic scene builder (§4.3): pure function of stepIndex.

import { edge, node, patch, patchMany, scene, callout, tok } from '../../scenes/common';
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
  return node('query', 'message', 'User Query', 24, 190, 160, 64, { sublabel: 'paraphrases', state });
}

function gate(state?: NodeState, sublabel?: string): SceneNode {
  return node('gate', 'router', 'Cache Gate', 24, 56, 160, 60, {
    sublabel: sublabel ?? 'cacheable read?',
    state,
  });
}

function embed(state?: NodeState, sublabel?: string): SceneNode {
  return node('embed', 'tool', 'Embed Query', 240, 80, 190, 64, {
    sublabel: sublabel ?? 'bge-large',
    state,
  });
}

function guard(state?: NodeState, sublabel?: string): SceneNode {
  return node('guard', 'checkpoint', 'Tenant & PII Guard', 240, 284, 190, 56, {
    sublabel: sublabel ?? 'namespaces · pii check',
    state,
  });
}

function cache(sublabel?: string, state?: NodeState): SceneNode {
  return node('cache', 'cache', 'Semantic Cache', 510, 60, 200, 64, {
    sublabel: sublabel ?? 'cos ≥ 0.91',
    state,
  });
}

function model(state?: NodeState, sublabel?: string): SceneNode {
  return node('model', 'tool', 'Model API', 510, 180, 200, 64, { sublabel: sublabel ?? 'full pipeline', state });
}

function answer(state?: NodeState): SceneNode {
  return node('answer', 'message', 'Answer', 770, 120, 180, 64, { state });
}

// ---------- edges ----------

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-q-embed', 'query', 'embed', 'retrieval'),
    edge('e-embed-cache', 'embed', 'cache', 'retrieval', { label: 'lookup' }),
    edge('e-embed-model', 'embed', 'model', 'prompt-flow', { label: 'miss' }),
    edge('e-cache-answer', 'cache', 'answer', 'citation', { label: 'cached' }),
    edge('e-model-answer', 'model', 'answer', 'prompt-flow'),
    edge('e-q-gate', 'query', 'gate', 'retrieval', { label: 'screen' }),
    edge('e-gate-cache', 'gate', 'cache', 'tool-call', { label: 'store' }),
    edge('e-guard-cache', 'guard', 'cache', 'checkpoint', { label: 'namespace' }),
  ];
}

// ---------- per-step scenes ----------

function s1(): SceneSpec {
  return scene(
    [query('active'), gate('idle'), embed('active'), guard('idle'), cache('exact-key only', 'conflict'), model('active'), answer('active')],
    patchMany(baseEdges(), { 'e-embed-model': { state: 'active' }, 'e-model-answer': { state: 'active' } }),
    [tok('t-q1', 'q ×40 forms', 210, 214, 'query', 'moving')],
    callout(
      40,
      356,
      'The same question paraphrased 40 ways re-runs the pipeline.\nExact-match caching never fires.\nEvery paraphrase is a brand-new key.',
      'warn',
    ),
  );
}

function s2(): SceneSpec {
  return scene(
    [query('active'), gate('idle'), embed('active'), guard('idle'), cache('string equality', 'conflict'), model('active'), answer('conflict')],
    patch(baseEdges(), 'e-embed-model', { state: 'active' }),
    [tok('t-var', 'variant #17', 210, 200, 'query', 'moving')],
    callout(
      40,
      356,
      "‘How do I reset my key?’ vs ‘reset api key how?’ — \nstring equality misses both,\nyet they embed to a single point.",
      'error',
    ),
  );
}

function s3(): SceneSpec {
  return scene(
    [query('active'), gate('active', 'read: idempotent ✓'), embed('active'), guard('idle'), cache('cos 0.97 ✓', 'hit'), model('idle'), answer('hit')],
    patchMany(baseEdges(), { 'e-embed-cache': { state: 'active' }, 'e-cache-answer': { state: 'active' } }),
    [tok('t-hit', 'serve cached', 680, 100, 'read', 'done')],
    callout(
      40,
      356,
      'Embed the query; a close-enough cached entry answers it.\nThe pipeline is skipped; the recompute cost is saved.\nStamp every entry with the KB version.',
      'info',
    ),
  );
}

function s4(): SceneSpec {
  return scene(
    [query('active'), gate('active'), embed('active'), guard('idle', 'pii: none'), cache('band 0.83–0.91', 'active'), model('active', 'confirm pass'), answer('idle')],
    patchMany(baseEdges(), { 'e-embed-cache': { state: 'active' }, 'e-embed-model': { state: 'active', label: 'confirm' } }),
    [tok('t-band', 'cos 0.88', 640, 148, 'query', 'waiting')],
    callout(
      40,
      356,
      'Exact-hash catches typos at zero risk — the first door.\n≥ 0.91 serves the cached entry directly.\nThe 0.83–0.91 band regenerates and verifies — never blind.',
      'info',
    ),
  );
}

function s5(): SceneSpec {
  return scene(
    [query('active'), gate('idle'), embed('mutated', 'v1.6 staged'), guard('idle'), cache('shadow build: v1.5 ∥ v1.6', 'mutated'), model('active'), answer('idle')],
    patchMany(baseEdges(), { 'e-embed-model': { state: 'active' }, 'e-gate-cache': { state: 'active', label: 'dual write' } }),
    [tok('t-dual', 'dual stamp', 434, 92, 'write', 'moving')],
    callout(
      40,
      356,
      'Every entry carries the embedding version that made it.\nA bump rebuilds a shadow keyspace in parallel.\nWiping the cache cold sends hit rate to zero overnight.',
      'info',
    ),
  );
}

function s6(): SceneSpec {
  return scene(
    [query('active'), gate('active', 'unique → passthrough'), embed('active'), guard('idle'), cache('write skipped', 'idle'), model('active'), answer('idle')],
    patchMany(baseEdges(), { 'e-q-gate': { state: 'active' }, 'e-embed-model': { state: 'active' }, 'e-model-answer': { state: 'active' } }),
    [tok('t-uniq', 'one-off q', 120, 140, 'query', 'blocked')],
    callout(
      40,
      356,
      'The write gate screens every candidate entry.\nUnique, low-value queries pass through uncached.\nStorage spent at zero reuse is just a slower bill.',
      'info',
    ),
  );
}

function s7(): SceneSpec {
  return scene(
    [query('active'), gate('locked', 'pii → never cache'), embed('active'), guard('locked', 'ns t-7702'), cache('ns:t-7702 · pii: 0', 'active'), model('idle'), answer('idle')],
    patchMany(baseEdges(), { 'e-guard-cache': { state: 'active' }, 'e-embed-cache': { state: 'active' } }),
    [tok('t-ns', 'tenant ns', 470, 262, 'read', 'moving')],
    callout(
      40,
      356,
      'Entries live in a per-tenant keyspace.\nA cross-tenant hit is not even expressible.\nPII-carrying queries are never cached.',
      'warn',
    ),
  );
}

function s8(): SceneSpec {
  return scene(
    [query('active'), gate('idle'), embed('active'), guard('idle'), cache('stale · v2.2', 'dead'), model('active'), answer()],
    patchMany(baseEdges(), { 'e-embed-model': { state: 'active' }, 'e-model-answer': { state: 'active' } }),
    [tok('t-purge', 'purge v2.3', 640, 128, 'flush', 'moving')],
    callout(
      40,
      356,
      'The KB shipped v2.4; the v2.3 entry is purged.\nThe pipeline recomputes — a correct miss.\nThresholds trade hit-rate for correctness.',
      'ok',
    ),
  );
}

function s9(): SceneSpec {
  return scene(
    [query('active'), gate('hit', '31% hit rate'), embed('hit'), guard('hit'), cache('hits saved recompute', 'hit'), model('idle'), answer('hit')],
    patchMany(baseEdges(), { 'e-embed-cache': { state: 'active' }, 'e-cache-answer': { state: 'active' } }),
    [tok('t-x4', '×4 cached', 680, 100, 'read', 'done')],
    callout(
      40,
      356,
      'Four hits per ten queries skip the whole pipeline.\nTokens, cost, and p50 latency fall together.\nThe ledger books the saved work as savings.',
      'ok',
    ),
  );
}

function s10(): SceneSpec {
  return scene(
    [query('active'), gate('idle'), embed('active'), guard('idle'), cache('cos 0.95 · wrong intent', 'conflict'), model('idle'), answer('conflict')],
    patchMany(baseEdges(), { 'e-embed-cache': { state: 'active' }, 'e-cache-answer': { state: 'conflict' } }),
    [tok('t-wrong', 'wrong hit', 680, 100, 'read', 'blocked')],
    callout(
      40,
      356,
      "cos 0.95 served an entry for a different question.\n‘reset my key’ is not ‘revoke a compromised key’.\nThe savings on the dashboard masked an incident.",
      'error',
    ),
  );
}

function s11(): SceneSpec {
  return scene(
    [query('active'), gate('idle'), embed('idle'), guard('idle'), cache('v2.3 · ttl 18h left', 'dead'), model('active', 'recompute now'), answer('conflict')],
    patchMany(baseEdges(), { 'e-embed-model': { state: 'active' }, 'e-model-answer': { state: 'conflict' } }),
    [tok('t-stale', 'stale served', 680, 150, 'flush', 'blocked')],
    callout(
      40,
      356,
      'Policy v2.4 shipped; the 24h TTL kept serving v2.3.\n30-day refunds were quoted for 18 hours after 7.\nTTL must be tagged with data_version, not time alone.',
      'error',
    ),
  );
}

function s12(): SceneSpec {
  return scene(
    [query(), gate('locked', 'reads only'), embed('hit'), guard('locked', 'per tenant'), cache('v2.4 ✓', 'hit'), model('idle'), answer('hit')],
    patchMany(baseEdges(), { 'e-embed-cache': { state: 'active' }, 'e-cache-answer': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      'Rule: cache idempotent reads only; band ≥ 0.91 to serve.\nVersion-stamp entries; partition per tenant; never PII.\nInvalidate on writes — a false hit looks like savings.',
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
      return s12();
  }
};

export const removedNodeIdsByStep: RemovedNodeIdsByStep = {};

// ---------- step metadata ----------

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
      'Embed the query; when cosine similarity clears the serve threshold against a cached entry, serve that entry and skip the retrieve-and-generate pipeline — its tokens, cost, and latency are saved. Stamp every entry with the KB version.',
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
    beat: 'technique',
    label: 'Two bands: 0.83 and 0.91',
    description:
      'Exact-hash equality is the first, zero-risk door for typos and repeats. Semantic hits serve at ≥ 0.91; the 0.83–0.91 band is a near-duplicate — regenerate and confirm against the entry, never serve blind.',
    codeRef: { snippetId: 'version-bands', highlightLines: [2, 3, 4] },
    metrics: { latencyMs: 350, estCostUsd: 0.003 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary: 'Vector stores expose score limits and pre-filters, so banding is a query parameter, not app-layer guesswork.',
        sourceId: 'qdrant-hybrid',
      },
    ],
  },
  {
    id: 'sc-05',
    beat: 'technique',
    label: 'Version-stamp, shadow-rebuild',
    description:
      'Every entry stamps the exact embedding-model version that produced it. An upgrade to v1.6 starts a parallel shadow rebuild of the new keyspace while old-version hits still serve; a cold wipe instead would send the hit rate to zero overnight.',
    codeRef: { snippetId: 'version-bands', highlightLines: [5, 6, 7, 8] },
    metrics: { tokensIn: 4800, estCostUsd: 0.018 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary: 'Provider caches are keyed to the model that wrote them; a model change is a new cache key space, never an in-place transform.',
        sourceId: 'anthropic-prompt-caching',
      },
    ],
  },
  {
    id: 'sc-06',
    beat: 'technique',
    label: 'The write gate',
    description:
      'A write gate screens every candidate: unique one-off or low-value queries pass through uncached, so only repeated idempotent intent is stored. Skipping those writes saves their cost — cache stuffing is storage spent at zero reuse.',
    codeRef: { snippetId: 'gate-receipt', highlightLines: [3] },
    metrics: { estCostUsd: -0.002 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary: 'Cache writes cost more than plain reads up front, so they only pay back on entries that actually repeat.',
        sourceId: 'anthropic-prompt-caching',
      },
    ],
  },
  {
    id: 'sc-07',
    beat: 'technique',
    label: 'Per-tenant, never PII',
    description:
      'Entries live in per-tenant keyspaces — a cross-tenant hit is not even expressible — and the guard refuses to cache anything carrying PII, no matter how good the similarity looks.',
    codeRef: { snippetId: 'version-bands', highlightLines: [12, 13, 14] },
    metrics: {},
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary: 'Vector databases filter by payload metadata before similarity search; a tenant field makes the namespace a query precondition.',
        sourceId: 'qdrant-hybrid',
      },
    ],
  },
  {
    id: 'sc-08',
    beat: 'insight',
    label: 'Stale entry, correct miss',
    description:
      'The KB shipped v2.4; the v2.3-stamped entry is purged and the pipeline recomputes. Thresholds trade hit-rate for correctness.',
    codeRef: { snippetId: 'trace-cache', highlightLines: [7, 8, 9] },
    metrics: { tokensIn: 700, estCostUsd: 0.003, latencyMs: 1200 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary: 'Fusion-style retrieval keys freshness off metadata versions as much as scores — the same discipline invalidates stamped entries.',
        sourceId: 'weaviate-hybrid',
      },
    ],
  },
  {
    id: 'sc-09',
    beat: 'insight',
    label: 'The hit-rate dividend',
    description:
      'At a 31% hit rate every served hit skips embed-band, retrieve, and generate — the negative token, cost, and latency deltas are exactly those saved recomputes, and they compound with traffic.',
    codeRef: { snippetId: 'trace-cache', highlightLines: [3, 5, 6] },
    metrics: { cacheHits: 4, tokensIn: -1100, estCostUsd: -0.014, latencyMs: -1900 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary: 'Cached reads are billed below fresh ones and answer faster; the dividend scales with how repetitive the traffic really is.',
        sourceId: 'anthropic-prompt-caching',
      },
    ],
  },
  {
    id: 'sc-10',
    beat: 'case',
    label: 'The false hit',
    description:
      "A threshold set too low served an answer to a different question — 'reset my key' is not 'revoke a compromised key'. Correctness incidents look exactly like savings on the cost dashboard.",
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
    id: 'sc-11',
    beat: 'case',
    label: 'The TTL that served a stale policy',
    description:
      'The refund policy changed at v2.4, but a 24-hour TTL kept serving the 18-hours-ago answer. The fix is a TTL tagged with data_version: any KB write purges the matching entries instead of waiting on the timer.',
    codeRef: { snippetId: 'version-bands', highlightLines: [9, 10] },
    metrics: { tokensIn: 900, estCostUsd: 0.004, latencyMs: 2100 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary: 'A write-tagged purge over a filtered keyspace removes exactly the affected entries; a blunt TTL sweep either waits too long or evicts too much.',
        sourceId: 'qdrant-hybrid',
      },
    ],
  },
  {
    id: 'sc-12',
    beat: 'recap',
    label: 'Caching decision rule',
    description:
      'Decision rule: cache idempotent reads only, band hits at the calibrated threshold, version-stamp entries, partition per tenant, never cache PII, and invalidate on writes — never on vibes.',
    codeRef: { snippetId: 'cache-yaml', highlightLines: [9, 10, 11, 12] },
    metrics: {},
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary: 'Explicit cache controls (TTL, keyed blocks) exist precisely so invalidation is a policy you declare, not an accident you discover.',
        sourceId: 'gemini-context-caching',
      },
    ],
  },
];

// ---------- snippets ----------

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
  'gate-receipt': {
    lang: 'json',
    title: 'Cache decision receipt',
    code: `{
  "query_id": "q_5521",
  "gate": { "idempotent_read": true, "pii": "none", "repeat_score": 0.77 },
  "keys": { "tenant": "t-7702", "embedding": "bge-large-en-v1.5" },
  "match": { "cos": 0.912, "entry": 412, "kb_version": "v2.4", "ttl_left_s": 53000 },
  "band": "SERVE",
  "action": "serve_cached_saved_1780_tok"
}`,
  },
  'version-bands': {
    lang: 'yaml',
    title: 'Bands, versioning, tenancy',
    code: `semantic_cache:
  bands:
    serve_at: 0.91        # direct hit
    confirm_at: 0.83      # near-dup → regenerate & verify
  embedding_models:
    active: bge-large-en-v1.5
    staging: bge-large-en-v1.6
    rebuild: shadow_parallel   # never wipe the live keyspace
  ttl:
    data_version_tagged: true  # KB write → purge matching entries
    default_seconds: 86400
  tenant:
    namespace_per_tenant: true
    pii_never_cached: true`,
  },
};

// ---------- lesson export ----------

export const lesson: Lesson = {
  id: 'semantic-cache-hit',
  title: 'Semantic Cache Hits & Invalidation',
  minutes: 11,
  difficulty: 'foundational',
  blurb: 'Embedding similarity, hit thresholds, and version-stamped invalidation.',
  prereqs: ['prompt-cache-economy'],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [
    source('anthropic-prompt-caching'),
    source('gemini-context-caching'),
    source('vllm-prefix-caching'),
    source('weaviate-hybrid'),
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
