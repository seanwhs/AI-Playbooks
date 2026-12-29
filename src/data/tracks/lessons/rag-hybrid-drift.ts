// Exemplar lesson: rag-hybrid-drift — "Hybrid RAG & Reranker Drift".
// Deterministic scene builder (§4.3): pure function of stepIndex.

import { cell, edge, node, patch, patchMany, scene, callout, tok } from '../../scenes/common';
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

// ---------- node factories ----------

function query(state?: NodeState): SceneNode {
  return node('query', 'message', 'User Query', 24, 190, 160, 64, {
    sublabel: '"quota for v2.3?"',
    state,
  });
}

function dense(state?: NodeState): SceneNode {
  return node('dense', 'retriever', 'Dense Retriever', 250, 60, 190, 64, {
    sublabel: 'bge-large · top 40',
    state,
  });
}

function lexical(state?: NodeState): SceneNode {
  return node('lexical', 'retriever', 'Lexical (BM25)', 250, 170, 190, 64, {
    sublabel: 'exact keywords',
    state,
  });
}

function store(cells?: SceneNode['cells'], sublabel = 'index v2.3', state?: NodeState): SceneNode {
  return node('store', 'cache', 'KB Index', 250, 270, 190, 150, { sublabel, state, cells });
}

function fusion(state?: NodeState): SceneNode {
  return node('fusion', 'router', 'RRF Fusion', 510, 130, 170, 64, { sublabel: 'k = 60', state });
}

function reranker(sublabel = 'cross-encoder', state?: NodeState): SceneNode {
  return node('reranker', 'judge', 'Reranker', 510, 250, 170, 64, { sublabel, state });
}

function answer(sublabel = 'draft', state?: NodeState): SceneNode {
  return node('answer', 'message', 'Answer', 740, 130, 190, 64, { sublabel, state });
}

function verifier(sublabel = 'citation check', state?: NodeState): SceneNode {
  return node('verifier', 'judge', 'Verifier', 740, 260, 190, 64, { sublabel, state });
}

// ---------- edges ----------

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-q-dense', 'query', 'dense', 'retrieval'),
    edge('e-q-lex', 'query', 'lexical', 'retrieval'),
    edge('e-dense-store', 'dense', 'store', 'retrieval'),
    edge('e-lex-store', 'lexical', 'store', 'retrieval'),
    edge('e-dense-fusion', 'dense', 'fusion', 'retrieval', { label: 'dense list' }),
    edge('e-lex-fusion', 'lexical', 'fusion', 'retrieval', { label: 'lexical list' }),
    edge('e-fusion-rerank', 'fusion', 'reranker', 'prompt-flow', { label: 'RRF pool' }),
    edge('e-rerank-answer', 'reranker', 'answer', 'prompt-flow', { label: 'top-k' }),
    edge('e-answer-verify', 'answer', 'verifier', 'citation', { label: 'claims' }),
    edge('e-store-verify', 'store', 'verifier', 'citation', { label: 'resolve' }),
  ];
}

// ---------- per-step scenes ----------

function s1(): SceneSpec {
  return scene(
    [query(), dense('active'), store(undefined, 'index v2.3', 'idle'), lexical('idle'), fusion('idle'), reranker(), answer(), verifier()],
    patch(baseEdges(), 'e-dense-store', { state: 'active' }),
    [tok('t-c41', 'c#41 · v1.2', 470, 88, 'read', 'done')],
    callout(
      40,
      356,
      "Semantic neighbors aren't version neighbors.\nDense-only top-k returns v1.2 pages for a v2.3 question.",
      'warn',
    ),
  );
}

function s2(): SceneSpec {
  return scene(
    [query('active'), dense('conflict'), store(), lexical('idle'), fusion('idle'), reranker(), answer('v1.2 quota', 'conflict'), verifier()],
    patchMany(baseEdges(), { 'e-q-dense': { state: 'active' }, 'e-dense-store': { state: 'active' }, 'e-rerank-answer': { state: 'conflict' } }),
    [tok('t-wrong', 'v1.2 page', 700, 106, 'read', 'blocked')],
    callout(
      40,
      356,
      'Draft cites the v1.2 quota page (2,400 rpm).\nv2.3 raised it to 10,000 rpm. Confidence: 0.86.',
      'error',
    ),
  );
}

function s3(): SceneSpec {
  return scene(
    [query('active'), dense('active'), store(), lexical('active'), fusion('idle'), reranker(), answer(), verifier()],
    patchMany(baseEdges(), { 'e-q-lex': { state: 'active' }, 'e-lex-store': { state: 'active' } }),
    [tok('t-lex', 'c#88 · v2.3', 470, 198, 'read', 'moving')],
    callout(
      40,
      356,
      'Add a lexical channel: BM25 hits "v2.3" exactly.\nExact tokens survive where embeddings blur.',
      'info',
    ),
  );
}

function s4(): SceneSpec {
  return scene(
    [query('active'), dense('active'), store(undefined, 'index v2.3', 'active'), lexical('active'), fusion('active'), reranker(), answer(), verifier()],
    patchMany(baseEdges(), { 'e-dense-fusion': { state: 'active' }, 'e-lex-fusion': { state: 'active' } }),
    [
      tok('t-r88', 'c#88 · v2.3', 500, 146, 'read', 'moving'),
      tok('t-r41', 'c#41 · v1.2', 500, 174, 'read', 'waiting'),
    ],
    callout(
      40,
      356,
      'Reciprocal-rank fusion merges both lists.\nThe v2.3 chunk surfaces; v1.2 noise stays in the pool.',
      'info',
    ),
  );
}

function s5(): SceneSpec {
  return scene(
    [query(), dense('active'), store(undefined, 'index v2.3', 'active'), lexical('active'), fusion('active'), reranker('score 0.35 floor', 'active'), answer(), verifier()],
    patch(baseEdges(), 'e-fusion-rerank', { state: 'active' }),
    [
      tok('t-pass', 'c#88 · 0.81 ✓', 692, 146, 'read', 'done'),
      tok('t-cut', 'c#41 · 0.22 ✗', 692, 174, 'flush', 'blocked'),
    ],
    callout(
      40,
      356,
      'The reranker reads query + chunk jointly.\nCut at k=6 and score ≥ 0.35 — beyond that is latency.',
      'info',
    ),
  );
}

function s6(): SceneSpec {
  const cells = [
    cell('kb-221', 'rpm table · rows 1–6'),
    cell('kb-222', 'rows 7–12 · overlap', 'active'),
    cell('kb-223', 'overlap window', 'active'),
  ];
  return scene(
    [query(), dense(), store(cells, 'chunk overlap', 'mutated'), lexical(), fusion(), reranker('chunk heal', 'active'), answer(), verifier()],
    patch(baseEdges(), 'e-dense-store', { state: 'active' }),
    [],
    callout(
      40,
      356,
      'A 512-token cut split the quota table.\nOverlap windows + heading-aware boundaries heal joins.',
      'info',
    ),
  );
}

function s7(): SceneSpec {
  return scene(
    [query(), dense('active'), store(undefined, 'index v2.3', 'active'), lexical('active'), fusion('active'), reranker('top 0.31 < 0.35', 'conflict'), answer('abstain'), verifier()],
    patch(baseEdges(), 'e-fusion-rerank', { state: 'active' }),
    [tok('t-abstain', 'abstain', 692, 150, 'flush', 'done')],
    callout(
      40,
      356,
      'When nothing clears the cutoff, say so and widen or escalate.\nAn abstention is a correct answer to a bad retrieval.',
      'ok',
    ),
  );
}

function s8(): SceneSpec {
  const cells = [cell('kb-221', 'slug moved 2d ago', 'conflict'), cell('kb-222', 'fresh', 'hit')];
  return scene(
    [query('active'), dense(), store(cells, 'freshness check', 'conflict'), lexical('conflict'), fusion(), reranker(), answer(), verifier()],
    patchMany(baseEdges(), { 'e-lex-store': { state: 'conflict' }, 'e-lex-fusion': { state: 'conflict' } }),
    [tok('t-stale', 'stale slug', 470, 198, 'flush', 'blocked')],
    callout(
      40,
      356,
      'The v2.3 page was renamed; the lexical hit still points at the old slug.\nFreshness metadata + reindex caught it at query time.',
      'error',
    ),
  );
}

function s9(): SceneSpec {
  return scene(
    [query(), dense('active'), store(undefined, 'index v2.3', 'active'), lexical('active'), fusion('active'), reranker('cross-encoder', 'active'), answer('draft', 'active'), verifier('citation check', 'active')],
    patchMany(baseEdges(), { 'e-answer-verify': { state: 'active' }, 'e-store-verify': { state: 'active' } }),
    [tok('t-cite', 'cite kb-221', 692, 286, 'read', 'moving')],
    callout(
      40,
      356,
      'Every claim ships with {chunk_id, version, span_quote}.\nThe verifier blocks the answer if a citation does not resolve.',
      'warn',
    ),
  );
}

function s10(): SceneSpec {
  return scene(
    [query(), dense('hit'), store(undefined, 'index v2.3', 'hit'), lexical('hit'), fusion('active'), reranker('2/2 resolve', 'hit'), answer('grounded 0.97', 'hit'), verifier('4/4 cited', 'hit')],
    patchMany(baseEdges(), { 'e-rerank-answer': { state: 'active' }, 'e-answer-verify': { state: 'active' } }),
    [tok('t-cited', 'cited 4/4', 692, 160, 'read', 'done')],
    callout(
      40,
      356,
      'Hybrid first, rerank second, cutoff third.\nCite or abstain — never paraphrase from memory.',
      'ok',
    ),
  );
}

function s11(): SceneSpec {
  return scene(
    [query(), dense('hit'), store(undefined, 'index v2.3', 'hit'), lexical('hit'), fusion('active'), reranker('2/2 resolve', 'hit'), answer('grounded 0.97', 'hit'), verifier('4/4 cited', 'hit')],
    patchMany(baseEdges(), { 'e-rerank-answer': { state: 'active' }, 'e-answer-verify': { state: 'active' } }),
    [tok('t-cited', 'cited 4/4', 692, 160, 'read', 'done')],
    callout(
      40,
      356,
      '□ Lexical + dense + RRF fusion\n□ Rerank with k-cut and score floor\n□ Overlap on structural boundaries\n□ Freshness filter + citation verifier',
      'ok',
    ),
  );
}

// ---------- builder exports ----------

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
    id: 'rg-01',
    beat: 'problem',
    label: 'Dense-only retrieval',
    description:
      'A dense-only retriever returns semantically near but wrong-version chunks. Embedding similarity cannot tell v1.2 from v2.3.',
    codeRef: { snippetId: 'trace-rag', highlightLines: [1, 2] },
    metrics: { toolCalls: 1, tokensIn: 600, estCostUsd: 0.002, latencyMs: 1200 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Managed vector stores make dense-only retrieval a one-liner — which is exactly why lexical drift goes unnoticed until versioned docs move.',
        sourceId: 'weaviate-hybrid',
      },
    ],
  },
  {
    id: 'rg-02',
    beat: 'problem',
    label: 'Wrong answer nearly ships',
    description:
      'The draft confidently cites the stale v1.2 quota page. Without a citation contract this ships and support hears about it first.',
    codeRef: { snippetId: 'trace-rag', highlightLines: [2, 9] },
    metrics: { tokensIn: 450, estCostUsd: 0.003, latencyMs: 900 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Citations APIs attach span-level citations to generated answers, exposing the wrong-source failure before it ships.',
        sourceId: 'anthropic-citations',
      },
    ],
  },
  {
    id: 'rg-03',
    beat: 'technique',
    label: 'Add a lexical channel',
    description:
      'Add BM25 alongside dense retrieval. Exact keyword matches survive where embeddings blur version numbers and SKUs.',
    codeRef: { snippetId: 'retrieval-yaml', highlightLines: [2, 3, 4, 5, 6, 7, 8] },
    metrics: { toolCalls: 1, estCostUsd: 0.001, latencyMs: 400 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Self-hosted engines pair BM25 sparse scores with dense vectors in one index; you own the channel weights.',
        sourceId: 'qdrant-hybrid',
      },
    ],
  },
  {
    id: 'rg-04',
    beat: 'technique',
    label: 'Fuse with RRF',
    description:
      'Reciprocal-rank fusion merges both channels into one candidate pool without tuned score scales. The v2.3 chunk surfaces.',
    codeRef: { snippetId: 'retrieval-yaml', highlightLines: [9, 10, 11, 12] },
    metrics: { toolCalls: 1, tokensIn: 700, estCostUsd: 0.002, latencyMs: 250 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Fusion and rerank compose as graph nodes with checkpointed state, so a bad candidate pool is replayable step by step.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'rg-05',
    beat: 'technique',
    label: 'Rerank, then cut',
    description:
      'A cross-encoder reranker reads query and chunk jointly, then a hard k-cut and score floor drop weak evidence like the v1.2 page.',
    codeRef: { snippetId: 'retrieval-yaml', highlightLines: [13, 14, 15, 16, 17] },
    metrics: { toolCalls: 1, tokensIn: 850, estCostUsd: 0.003, latencyMs: 600 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Hybrid search with fusion is one parameterized query on managed platforms; the cutoff policy still lives in your application.',
        sourceId: 'weaviate-hybrid',
      },
    ],
  },
  {
    id: 'rg-06',
    beat: 'insight',
    label: 'Chunk boundaries split tables',
    description:
      'A 512-token cut split the quota table across two chunks. Overlap windows and heading-aware boundaries heal structural joins.',
    codeRef: { snippetId: 'trace-rag', highlightLines: [7] },
    metrics: { tokensIn: 250, estCostUsd: 0.001, latencyMs: 150 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'RAG grounds generation in retrieved passages; chunk boundaries define what a passage is. Treat granularity as a first-class design choice.',
        sourceId: 'lewis-rag-2020',
      },
    ],
  },
  {
    id: 'rg-07',
    beat: 'insight',
    label: 'Abstain beats confabulate',
    description:
      'When nothing clears the score floor, the pipeline abstains and widens the search instead of answering. Precision trade-offs are explicit.',
    codeRef: { snippetId: 'retrieval-yaml', highlightLines: [16, 17] },
    metrics: { latencyMs: 150 },
  },
  {
    id: 'rg-08',
    beat: 'case',
    label: 'Index drift',
    description:
      'The v2.3 page was renamed and the lexical hit still points at the old slug. Freshness metadata and a reindex caught it at query time.',
    codeRef: { snippetId: 'trace-rag', highlightLines: [8] },
    metrics: { toolCalls: 1, estCostUsd: 0.001, latencyMs: 300 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Self-hosted indexes drift when the reindex cadence lags the CMS; metadata filters catch stale documents at query time.',
        sourceId: 'qdrant-hybrid',
      },
    ],
  },
  {
    id: 'rg-09',
    beat: 'case',
    label: 'Citation contract',
    description:
      'Every claim ships with chunk id, version, and a verbatim span quote. The verifier blocks the answer when a citation fails to resolve.',
    codeRef: { snippetId: 'citation-json', highlightLines: [2, 3, 4, 5, 6, 7, 8] },
    metrics: { toolCalls: 1, tokensIn: 500, estCostUsd: 0.002, latencyMs: 500 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'The verifier contract mirrors provider citation APIs: cite spans, resolve them against retrieved content, drop what fails.',
        sourceId: 'anthropic-citations',
      },
    ],
  },
  {
    id: 'rg-10',
    beat: 'recap',
    label: 'Grounded steady state',
    description:
      'Hybrid retrieval, rerank, cutoff, and a citation verifier. Groundedness 0.97, four of four citations resolve, nothing paraphrased from memory.',
    codeRef: { snippetId: 'trace-rag', highlightLines: [9, 10, 11] },
    metrics: { toolCalls: 1, tokensIn: 400, estCostUsd: 0.002, latencyMs: 700 },
  },
  {
    id: 'rg-11',
    beat: 'recap',
    label: 'Hybrid RAG checklist',
    description:
      'The checklist: both retrieval channels, fusion, rerank with k-cut and score floor, overlap on structural boundaries, freshness filter, citation verifier.',
    codeRef: { snippetId: 'citation-json', highlightLines: [12] },
    metrics: {},
  },
];

// ---------- snippets ----------

const snippets: Lesson['snippets'] = {
  'retrieval-yaml': {
    lang: 'yaml',
    title: 'Hybrid retrieval config',
    code: `retrieval:
  channels:
    dense:
      model: bge-large-en-v1.5
      top_k: 40
    lexical:
      engine: bm25
      top_k: 40
  fusion:
    method: rrf
    k: 60
    pool: 24
rerank:
  model: cross-encoder-v2
  top_k: 6
  score_floor: 0.35
  on_no_pass: abstain
freshness:
  max_age_days: 90
  on_stale: refetch`,
  },
  'citation-json': {
    lang: 'json',
    title: 'Citation contract',
    code: `{
  "contract": "answer.v2",
  "claim": {
    "text": "Rate limit is 10,000 rpm for v2.3 keys",
    "citation": {
      "chunk_id": "kb-221",
      "doc_version": "2.3",
      "span_quote": "…v2.3 keys: 10,000 requests/min…",
      "retrieved_at": "2026-12-29T09:14:07Z"
    }
  },
  "verifier": "resolve(chunk_id, doc_version) ∈ retrieved_set"
}`,
  },
  'trace-rag': {
    lang: 'text',
    title: 'Redacted trace: hybrid query → grounded answer',
    code: `→ query: "quota limit for v2.3 API keys?"
← dense top-8: c#41(v1.2,.71) c#17(v1.2,.68) …  [drift]
+ lexical bm25: c#88(v2.3, exact) c#90(v2.3)
:: RRF pool (k=60): c#88, c#41, c#90, … 12 candidates
:: rerank: c#88 0.81 ✓ · c#41 0.22 ✗ (floor 0.35)
:: c#41 → v1.2 quota page → CUT
:: chunk-221/222 overlap heals rpm table split
:: freshness: c#88 page moved 2d ago → refetch ok
← answer: "v2.3 keys: 10,000 rpm"
:: citations: [kb-221·v2.3 span ✓, kb-222·v2.3 span ✓]
:: verifier: 2/2 resolve → grounded 0.97
✓ 200 (abstain would return 204 + widen-search)`,
  },
};

// ---------- lesson export ----------

export const lesson: Lesson = {
  id: 'rag-hybrid-drift',
  title: 'Hybrid RAG & Reranker Drift',
  minutes: 13,
  difficulty: 'intermediate',
  blurb:
    'Dense + lexical fusion, reranker cutoffs, chunk overlap — and the citation contract that catches drift.',
  prereqs: ['context-compaction'],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [
    source('lewis-rag-2020'),
    source('weaviate-hybrid'),
    source('qdrant-hybrid'),
    source('anthropic-citations'),
    source('langgraph-memory'),
  ],
  checkpointQuestion: {
    prompt: 'The top reranker score is 0.31, below your 0.35 floor. What should the pipeline do?',
    options: [
      'Generate anyway and cite the top chunk',
      'Lower the floor silently and continue',
      'Abstain: widen the search or escalate instead of answering',
      'Retry dense retrieval with the same query until the score improves',
    ],
    correctIndex: 2,
    explanation:
      'The score floor exists to catch "semantically near, factually wrong" retrievals. Abstention is the correct response; retrying identical inputs reproduces the same result.',
  },
};
