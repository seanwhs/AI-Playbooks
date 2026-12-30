// Lesson: chunking-strategy-drift — "Chunking Strategy Drift & Late Chunking".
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

function doc(cells: SceneCell[], sublabel: string, state?: NodeState): SceneNode {
  return node('doc', 'chunk', 'Policy Doc', 24, 124, 210, 200, { sublabel, state, cells });
}

function plan(sublabel: string, state?: NodeState): SceneNode {
  return node('plan', 'router', 'Chunk Plan', 274, 24, 210, 70, { sublabel, state });
}

function embed(sublabel: string, state?: NodeState): SceneNode {
  return node('embed', 'tool', 'Embedder', 274, 124, 210, 70, { sublabel, state });
}

function index(sublabel: string, state?: NodeState, cells?: SceneCell[]): SceneNode {
  return node('index', 'cache', 'Vector Index', 274, 228, 210, 96, { sublabel, state, cells });
}

function query(sublabel: string, state?: NodeState): SceneNode {
  return node('query', 'message', 'Query', 24, 24, 210, 70, { sublabel, state });
}

function retr(sublabel: string, state?: NodeState): SceneNode {
  return node('retr', 'retriever', 'Parent Expand', 514, 228, 200, 96, { sublabel, state });
}

function answer(sublabel: string, state?: NodeState): SceneNode {
  return node('answer', 'message', 'Answer', 514, 124, 200, 70, { sublabel, state });
}

function gate(cells: SceneCell[], sublabel: string, state?: NodeState): SceneNode {
  return node('gate', 'checkpoint', 'Drift Gate', 744, 124, 192, 116, { sublabel, state, cells });
}

// ---------- cells ----------

const c = (key: string, val: string, state?: NodeState): SceneCell => cell(key, val, state);

function gateRows(exc: string, cite: string, state: NodeState): SceneCell[] {
  return [c('missed_exc', exc, state), c('cite_recall', cite, state)];
}

// ---------- edges ----------

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-query-index', 'query', 'index', 'retrieval', { label: 'top-k' }),
    edge('e-doc-plan', 'doc', 'plan', 'prompt-flow', { label: 'split' }),
    edge('e-plan-embed', 'plan', 'embed', 'tool-call', { label: 'units' }),
    edge('e-embed-index', 'embed', 'index', 'retrieval', { label: 'upsert' }),
    edge('e-index-retr', 'index', 'retr', 'retrieval', { label: 'child hits' }),
    edge('e-retr-answer', 'retr', 'answer', 'citation', { label: 'parent span' }),
    edge('e-answer-gate', 'answer', 'gate', 'checkpoint', { label: 'claims' }),
    edge('e-gate-plan', 'gate', 'plan', 'fallback', { label: 're-index' }),
  ];
}

// ---------- per-step scenes ----------

function s1(): SceneSpec {
  const nodes = [
    query('transferable to a 2nd owner?', 'active'),
    doc(
      [
        c('c4', 'Coverage: 5 years', 'active'),
        c('c5', 'Exception: void on resale', 'dead'),
        c('cut', '512-tok window boundary', 'conflict'),
        c('c6', 'shipping terms', 'idle'),
      ],
      'warranty_policy.md · fixed 512',
      'conflict',
    ),
    plan('fixed 512 tok · no structure', 'conflict'),
    embed('text-embedding-3 · per chunk', 'idle'),
    index('gen=v1 · 2,310 chunks', 'active', [c('topk', 'c4 0.83 · c5 0.61', 'conflict')]),
    retr('score cutoff → c5 dropped', 'idle'),
    answer('"Yes — covered 5 years."', 'conflict'),
    gate(gateRows('0.18', '0.71', 'idle'), 'gate not wired', 'idle'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-query-index': { state: 'active' },
    'e-doc-plan': { state: 'active' },
    'e-index-retr': { state: 'conflict' },
    'e-retr-answer': { state: 'conflict' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-q1', 'query', 130, 104, 'query', 'moving')],
    callout(
      40,
      356,
      'Clause and its exception land in different chunks.\nc4 scores 0.83, c5 falls under the cutoff at 0.61.\nThe answer overclaims: coverage 5 years, no caveats.',
      'error',
    ),
  );
}

function s2(): SceneSpec {
  const nodes = [
    query('EU claims change in 2025?', 'active'),
    doc(
      [
        c('c6', 'EU claims | 2024: 1,208', 'active'),
        c('c7', '2025: 1,244 · it increased 3%', 'conflict'),
        c('title', 'title path STRIPPED', 'dead'),
        c('c8', 'appendix table header', 'idle'),
      ],
      'row split at a byte boundary',
      'conflict',
    ),
    plan('fixed 512 tok · title removed', 'conflict'),
    embed('text-embedding-3 · per chunk', 'idle'),
    index('gen=v1 · no doc context', 'conflict', [c('topk', 'c7 0.79 only', 'conflict')]),
    retr('c6 not recalled', 'idle'),
    answer('"It" has no referent — guess', 'conflict'),
    gate(gateRows('0.18', '0.71', 'conflict'), '2nd failure class', 'conflict'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-query-index': { state: 'active' },
    'e-doc-plan': { state: 'conflict' },
    'e-index-retr': { state: 'conflict' },
    'e-answer-gate': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-q2', 'query 2', 130, 104, 'query', 'moving'), tok('t-lost', 'it = ?', 600, 210, 'flush', 'blocked')],
    callout(
      40,
      356,
      'Second query, same bug class: "it increased 3%".\nThe referent lived in the doc title, which was stripped.\nA chunk is not a document — context is not free.',
      'error',
    ),
  );
}

function s3(): SceneSpec {
  const nodes = [
    query('transferable to a 2nd owner?', 'active'),
    doc(
      [
        c('s1', '§2 Coverage — clause whole', 'locked'),
        c('s1x', '§2 Exception — same unit', 'locked'),
        c('s2', '§3 Shipping terms', 'idle'),
        c('s3', '§4 Claims table', 'idle'),
      ],
      'structure-aware: heading → clause → table',
      'mutated',
    ),
    plan('structure_aware · keep clause whole', 'active'),
    embed('text-embedding-3 · per unit', 'active'),
    index('re-chunk queued', 'mutated', [c('units', '2,310 → 1,974 units', 'mutated')]),
    retr('expansion pending', 'idle'),
    answer('awaiting re-index', 'idle'),
    gate(gateRows('—', '—', 'idle'), 'suite queued', 'idle'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-doc-plan': { state: 'active' },
    'e-plan-embed': { state: 'active' },
    'e-embed-index': { state: 'active' },
    'e-index-retr': { state: 'dashed' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-unit', 'clause unit', 380, 104, 'write', 'moving')],
    callout(
      40,
      356,
      'Chunk on structure, not on a byte counter: heading, clause,\nparagraph and table rows stay whole inside one unit.\nExceptions now travel with the claim they qualify.',
      'info',
    ),
  );
}

function s4(): SceneSpec {
  const nodes = [
    query('EU claims change in 2025?', 'active'),
    doc(
      [
        c('hdr', 'policy > §4 Claims > 2025', 'locked'),
        c('c7', '2024: 1,208 · 2025: 1,244 · +3%', 'hit'),
        c('c8', 'policy > §4 Claims > method', 'locked'),
        c('cost', '+46 tok per chunk', 'mutated'),
      ],
      'every chunk carries its title path',
      'mutated',
    ),
    plan('breadcrumb: prepend_title_path', 'active'),
    embed('embed title + body together', 'active'),
    index('gen=v2 metadata: section_id', 'hit', [c('meta', 'doc_id · section_id', 'locked')]),
    retr('referent resolved', 'active'),
    answer('EU claims up 3% (1,208 → 1,244)', 'hit'),
    gate(gateRows('—', '—', 'idle'), 'checking', 'idle'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-doc-plan': { state: 'active' },
    'e-embed-index': { state: 'active' },
    'e-index-retr': { state: 'active' },
    'e-retr-answer': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-crumb', 'title path', 380, 200, 'write', 'moving')],
    callout(
      40,
      356,
      'Prepend a breadcrumb header to every chunk:\n"policy > §4 Claims > 2025" plus the section sentence.\nIt costs ~46 tokens and buys the referent back.',
      'ok',
    ),
  );
}

function s5(): SceneSpec {
  const nodes = [
    query('transferable to a 2nd owner?', 'active'),
    doc(
      [
        c('p2', 'parent: §2 Coverage (1.4k tok)', 'locked'),
        c('c2a', 'child: coverage sentence', 'hit'),
        c('c2b', 'child: exception clause', 'hit'),
        c('c2c', 'child: transfer rule', 'active'),
      ],
      'child chunks match · parent answers',
      'hit',
    ),
    plan('parent_child: child 256 → parent §2', 'active'),
    embed('dual vector store (child + parent)', 'active'),
    index('children indexed · parents stored', 'hit', [c('hop', 'child → parent', 'active')]),
    retr('expand §2 whole section', 'active'),
    answer('5 years, but void on resale [§2]', 'hit'),
    gate(gateRows('0.18 → retest', '—', 'idle'), 'post-change eval', 'active'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-query-index': { state: 'active' },
    'e-index-retr': { state: 'active' },
    'e-retr-answer': { state: 'active' },
    'e-answer-gate': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-child', 'child hit 0.91', 620, 262, 'read', 'moving'), tok('t-parent', 'parent span', 620, 208, 'read', 'moving')],
    callout(
      40,
      356,
      'Match small child chunks for precision, then expand to the parent\nsection before the model reads it — one extra hop, whole facts.\nThe exception now sits inside the quoted span.',
      'ok',
    ),
  );
}

function s6(): SceneSpec {
  const nodes = [
    query('transferable to a 2nd owner?', 'active'),
    doc(
      [
        c('enc', 'encode FULL doc once (3,140 tok)', 'active'),
        c('pool', 'pool per chunk afterwards', 'mutated'),
        c('c2b', '"void on resale" + doc context', 'hit'),
        c('c2a', '"5 years" + doc context', 'hit'),
      ],
      'late chunking: split after the transformer',
      'mutated',
    ),
    plan('strategy + pooling stage', 'active'),
    embed('encoder sees the whole document', 'mutated'),
    index('context-aware vectors', 'mutated', [c('sim', 'c5 0.61 → 0.86', 'hit')]),
    retr('both clauses recalled', 'active'),
    answer('5 years · void on resale [§2]', 'hit'),
    gate(gateRows('0.11 (trend)', '—', 'idle'), 'partial', 'active'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-doc-plan': { state: 'active' },
    'e-plan-embed': { state: 'active' },
    'e-embed-index': { state: 'active' },
    'e-index-retr': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-doc', 'full doc pass', 380, 104, 'write', 'moving'), tok('t-pool', 'pool per chunk', 380, 214, 'write', 'moving')],
    callout(
      40,
      356,
      'Late chunking: run ONE forward pass over the whole document,\nthen pool token vectors inside each chunk boundary.\nSentence vectors keep the document context they were earned in.',
      'info',
    ),
  );
}

function s7(): SceneSpec {
  const nodes = [
    query('any query during migration', 'conflict'),
    doc(
      [
        c('old', 'gen=v1 vectors (late chunk off)', 'dead'),
        c('new', 'gen=v2 vectors (late chunking)', 'active'),
        c('mix', 'same index, two spaces', 'conflict'),
        c('stamp', 'generation stamp required', 'locked'),
      ],
      'strategy change = new embedding space',
      'conflict',
    ),
    plan('strategy changed → RE-INDEX', 'mutated'),
    embed('re-encode 1,974 units', 'active'),
    index('MIXED GEN · scores uncomparable', 'conflict', [c('alias', 'v1 → v2 swap pending', 'conflict')]),
    retr('rankings scrambled', 'conflict'),
    answer('regresses until alias swap', 'conflict'),
    gate(gateRows('0.24 mixed', '0.58', 'conflict'), 'BLOCK', 'conflict'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-embed-index': { state: 'conflict' },
    'e-query-index': { state: 'conflict' },
    'e-index-retr': { state: 'conflict' },
    'e-gate-plan': { state: 'conflict' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-stamp', 'stamp gen=v2', 380, 268, 'write', 'moving'), tok('t-poison', 'mixed space', 620, 262, 'flush', 'blocked')],
    callout(
      40,
      356,
      'Changing ANY chunking or embedding strategy changes the vector space.\nOld and new vectors are not comparable — mixed indexes poison ranking.\nVersion-stamp the index, backfill, then atomic alias swap.',
      'warn',
    ),
  );
}

function s8(): SceneSpec {
  const nodes = [
    query('returns window for EU orders?', 'active'),
    doc(
      [
        c('c9', '§5 Returns (copy A)', 'hit'),
        c('c9b', '§5 Returns (copy B · 15% overlap)', 'spill'),
        c('c9c', '§5 Returns (copy C)', 'spill'),
        c('dedup', 'key = doc_id + section_id', 'locked'),
      ],
      'overlap duplicated the same section',
      'spill',
    ),
    plan('overlap 15% · dedupe by section', 'mutated'),
    embed('embedder unchanged', 'idle'),
    index('gen=v2 · dedupe group_by(section)', 'mutated', [c('k10', '8 slots → 4 sections', 'mutated')]),
    retr('4 distinct sections now', 'active'),
    answer('30 days, EU statutory 14 [§5]', 'hit'),
    gate(gateRows('0.05', '0.92', 'active'), 'dup ratio 0.07', 'active'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-query-index': { state: 'active' },
    'e-index-retr': { state: 'active' },
    'e-retr-answer': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-dup', 'dup collapsed', 620, 214, 'flush', 'moving')],
    callout(
      40,
      356,
      '15% overlap plus structure-aware splits duplicated one section.\nThree near-identical chunks ate 8 of 8 top-k slots.\nDeduplicate on doc_id + section_id before the prompt is built.',
      'warn',
    ),
  );
}

function s9(): SceneSpec {
  const nodes = [
    query('drift suite · 240 claims', 'active'),
    doc(
      [
        c('caseA', 'missed exception: 18% → 4%', 'hit'),
        c('caseB', 'lost referent: 11% → 2%', 'hit'),
        c('caseC', 'overclaim: 6% → 1%', 'hit'),
        c('reg', '2 regressions quarantined', 'mutated'),
      ],
      'same eval set, gen=v2 vs gen=v1',
      'mutated',
    ),
    plan('policy frozen at v2', 'locked'),
    embed('embedder version pinned', 'locked'),
    index('gen=v2 serving · gen=v1 archived', 'hit', [c('alias', 'alias → v2 ✓', 'hit')]),
    retr('parent spans cited verbatim', 'active'),
    answer('claims match the exception set', 'hit'),
    gate(gateRows('0.04 ≤ 0.06 PASS', '0.94 ≥ 0.90 PASS', 'hit'), 'gate passed', 'hit'),
  ];
  const edges = patch(
    patchMany(baseEdges(), {
      'e-answer-gate': { state: 'active' },
      'e-gate-plan': { state: 'dashed' },
    }),
    'e-query-index',
    { state: 'active' },
  );
  return scene(
    nodes,
    edges,
    [tok('t-eval', 'suite run', 660, 190, 'read', 'moving')],
    callout(
      40,
      356,
      'Re-indexed, then re-evaluated on the SAME claim set:\nmissed-exception 18% → 4%, citation recall 0.71 → 0.94.\nThe drift gate passes, so the new chunks are allowed to ship.',
      'ok',
    ),
  );
}

function s10(): SceneSpec {
  const nodes = [
    query('policy: chunking contract', 'active'),
    doc(
      [
        c('r1', 'structure_aware + keep_clause_whole', 'locked'),
        c('r2', 'breadcrumb: title path per chunk', 'locked'),
        c('r3', 'child 256 → parent section span', 'locked'),
        c('r4', 'late chunking (encode, then pool)', 'locked'),
      ],
      'policy block 1/2',
      'locked',
    ),
    plan('version stamped: gen=v2', 'locked'),
    embed('pinned model + dims 1536', 'locked'),
    index('dedupe key · alias swap', 'hit', [c('rule', 'mixed_generation_reads: false', 'locked')]),
    retr('expand → quote → cite', 'active'),
    answer('claims carry §-level citations', 'hit'),
    gate(gateRows('max 0.06', 'min 0.90', 'hit'), 'release gate', 'hit'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-doc-plan': { state: 'active' },
    'e-retr-answer': { state: 'active' },
    'e-answer-gate': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-policy', 'policy as code', 380, 104, 'write', 'moving')],
    callout(
      40,
      356,
      'The chunking policy is config, reviewed like code:\nstrategy, breadcrumb, parent-child, late pooling, dedupe key,\ngeneration stamp and the gate thresholds that release it.',
      'info',
    ),
  );
}

function s11(): SceneSpec {
  const nodes = [
    query('before you touch chunking', 'active'),
    doc(
      [
        c('k1', '1. facts and exceptions share one unit', 'locked'),
        c('k2', '2. every chunk knows its title path', 'locked'),
        c('k3', '3. match small, feed the parent', 'locked'),
        c('k4', '4. dedupe on doc_id + section_id', 'locked'),
      ],
      'checklist item 5 → re-index + re-eval',
      'active',
    ),
    plan('change = new generation id', 'mutated'),
    embed('re-encode ALL units', 'mutated'),
    index('backfill → alias swap → archive old', 'mutated', [c('k5', 'no mixed reads', 'locked')]),
    retr('cutoff tuned on eval, not vibes', 'active'),
    answer('ship only if the gate passes', 'hit'),
    gate(
      [
        c('k6', 'missed-exception ≤ 0.06', 'hit'),
        c('k7', 'citation_recall ≥ 0.90', 'hit'),
        c('k8', 'dup_ratio ≤ 0.10', 'hit'),
      ],
      'gate = release condition',
      'hit',
    ),
  ];
  const edges = patchMany(baseEdges(), {
    'e-answer-gate': { state: 'active' },
    'e-gate-plan': { state: 'dashed' },
    'e-embed-index': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-check', 'checklist', 130, 104, 'query', 'moving')],
    callout(
      40,
      356,
      'Boundaries decide what a retriever can ever say.\nChange a strategy → version-stamped re-index → re-run the gate.\nNever let two embedding generations answer the same query.',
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
    id: 'csd-01',
    beat: 'problem',
    label: 'Fixed 512 splits the clause',
    description:
      'Fixed 512-token windows put "Coverage: 5 years" in c4 and "Exception: void on resale" in c5. Only c4 clears the score cutoff, so the answer overclaims with no caveat.',
    codeRef: { snippetId: 'chunk-failures-json', highlightLines: [4, 5, 6, 7] },
    metrics: { toolCalls: 1, tokensIn: 940, estCostUsd: 0.004, latencyMs: 1500 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Vector stores return whatever chunk was stored; ranking cannot restore a fact that the splitter cut away.',
        sourceId: 'qdrant-hybrid',
      },
    ],
  },
  {
    id: 'csd-02',
    beat: 'problem',
    label: 'A chunk without its title',
    description:
      'The claims table is split mid-row and the doc title was stripped, so the stored text is "it increased 3%" with no referent. Retrieval scores fine and the answer still guesses.',
    codeRef: { snippetId: 'chunk-failures-json', highlightLines: [11, 12, 13, 14] },
    metrics: { toolCalls: 1, tokensIn: 1120, estCostUsd: 0.005, latencyMs: 1700, retries: 1 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Hybrid pipelines lean on stored payload metadata; a chunk that lost its hierarchy path also lost its lexical handles.',
        sourceId: 'weaviate-hybrid',
      },
    ],
  },
  {
    id: 'csd-03',
    beat: 'technique',
    label: 'Chunk on structure',
    description:
      'Switch the plan to structure-aware units: heading, clause, paragraph and table row stay whole, bounded 180–512 tokens. An exception clause now lives with the claim it qualifies.',
    codeRef: { snippetId: 'chunk-plan-yaml', highlightLines: [2, 3, 4, 5, 6] },
    metrics: { toolCalls: 12, tokensIn: 1240, estCostUsd: 0.006, latencyMs: 300 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Retrieval quality is set at ingest: units must be semantically self-contained before any ranker can help.',
        sourceId: 'weaviate-hybrid',
      },
    ],
  },
  {
    id: 'csd-04',
    beat: 'technique',
    label: 'Breadcrumb headers',
    description:
      'Prepend a title-path header ("policy > §4 Claims > 2025") to every chunk, ~46 extra tokens per unit, and embed header plus body together. The referent is recovered inside the chunk itself.',
    codeRef: { snippetId: 'chunk-plan-yaml', highlightLines: [7, 8, 9] },
    metrics: { tokensIn: 46, toolCalls: 12, estCostUsd: 0.001, latencyMs: 60 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Section paths come out of the same structured extraction pass that produces units, so breadcrumbs are metadata you already have.',
        sourceId: 'langextract',
      },
    ],
  },
  {
    id: 'csd-05',
    beat: 'technique',
    label: 'Parent-child retrieval',
    description:
      'Index small child chunks for precise matching and store their parent sections. Match on the child, hand the parent span to the model: one extra hop, and total prompt tokens drop because fewer whole chunks are stuffed in.',
    codeRef: { snippetId: 'chunk-plan-yaml', highlightLines: [10, 11, 12] },
    metrics: { toolCalls: 2, tokensIn: -320, cacheHits: 0, estCostUsd: -0.002, latencyMs: 120 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'What the model can use depends on where facts sit in the attended span; expanding to the parent keeps both clauses adjacent.',
        sourceId: 'lost-in-middle',
      },
    ],
  },
  {
    id: 'csd-06',
    beat: 'insight',
    label: 'Late chunking',
    description:
      'Encode the FULL document once, then pool token vectors within each chunk boundary. Sentence vectors inherit document context, so "void on resale" rises from 0.61 to 0.86 and is finally recalled.',
    codeRef: { snippetId: 'late-chunking-text', highlightLines: [2, 3, 4, 5, 6] },
    metrics: { toolCalls: 3, tokensIn: 3140, estCostUsd: 0.009, latencyMs: 2200 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Whole-document encoding is a batching decision for a local embedder; multi-GPU serving keeps the long pass practical.',
        sourceId: 'vllm-mp',
      },
    ],
  },
  {
    id: 'csd-07',
    beat: 'insight',
    label: 'Strategy change = re-index',
    description:
      'A new chunking or embedding strategy is a new vector space. Stamps carry a generation id, the whole corpus is backfilled, and the alias swaps atomically — mixed old/new embeddings make scores uncomparable.',
    codeRef: { snippetId: 'chunk-plan-yaml', highlightLines: [13, 14, 15, 16, 17] },
    metrics: { toolCalls: 24, tokensIn: 74000, estCostUsd: 0.021, latencyMs: 5400 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Retrieval is a pipeline assumption, not a parameter: changing chunking or the embedder means re-generating the index it feeds.',
        sourceId: 'lewis-rag-2020',
      },
    ],
  },
  {
    id: 'csd-08',
    beat: 'case',
    label: 'Overlap floods top-k',
    description:
      'With 15% overlap the same returns section appeared three times and filled all eight top-k slots. Deduplicating on doc_id + section_id reclaimed four slots and cut prompt tokens by 680.',
    codeRef: { snippetId: 'chunk-plan-yaml', highlightLines: [18, 19] },
    metrics: { toolCalls: 2, tokensIn: -680, cacheHits: 0, estCostUsd: -0.002, latencyMs: -260 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Grouped retrieval collapses repeats of one document or section, so the cutoff spends its budget on distinct evidence.',
        sourceId: 'qdrant-hybrid',
      },
    ],
  },
  {
    id: 'csd-09',
    beat: 'case',
    label: 'Drift eval after re-index',
    description:
      'The same 240-claim suite runs against gen=v1 and gen=v2: missed-exception rate 18% → 4%, citation recall 0.71 → 0.94. Both thresholds pass, so the gate lets the new index serve traffic.',
    codeRef: { snippetId: 'drift-gate-yaml', highlightLines: [3, 4, 5] },
    metrics: { toolCalls: 40, tokensIn: 1200, estCostUsd: 0.008, latencyMs: 2600 },
  },
  {
    id: 'csd-10',
    beat: 'recap',
    label: 'Chunking policy as config',
    description:
      'One reviewed file owns the whole behaviour: strategy, breadcrumb, parent-child sizes, re-index generation stamp, dedupe key. Changing retrieval is a config change with a blast radius you can read.',
    codeRef: { snippetId: 'chunk-plan-yaml', highlightLines: [1, 7, 10, 13, 18] },
    metrics: {},
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Hybrid knobs (fusion weights, cutoffs) belong beside the chunk policy they depend on, not scattered across services.',
        sourceId: 'weaviate-hybrid',
      },
    ],
  },
  {
    id: 'csd-11',
    beat: 'recap',
    label: 'Boundary checklist',
    description:
      'Checklist: keep claims and exceptions in one unit, breadcrumb every chunk, match child and feed parent, dedupe by section, re-index with a version stamp, and gate release on drift eval.',
    codeRef: { snippetId: 'drift-gate-yaml', highlightLines: [2, 6, 7] },
    metrics: {},
  },
];

// ---------- snippets ----------

const snippets: Lesson['snippets'] = {
  'chunk-failures-json': {
    lang: 'json',
    title: 'Two retrieval failures caused by boundaries',
    code: `{
  "case_1": {
    "query": "Is the warranty transferable to a second owner?",
    "retrieved": {"policy_c4": 0.83, "policy_c5": 0.61},
    "dropped": "policy_c5 = 'Exception: void on resale.'",
    "answer": "Yes — covered for 5 years.",
    "defect": "the exception sentence lives in the next chunk"
  },
  "case_2": {
    "query": "How did EU warranty claims change in 2025?",
    "retrieved": {"claims_c7": 0.79},
    "text": "…In 2024: 1,208. In 2025: 1,244. it increased 3%.",
    "defect": "row split across c6/c7 and the doc title was stripped",
    "answer": "'it' has no referent, so the model guesses"
  }
}`,
  },
  'chunk-plan-yaml': {
    lang: 'yaml',
    title: 'Chunking policy (gen v2)',
    code: `chunking:
  strategy: structure_aware
  min_tokens: 180
  max_tokens: 512
  overlap_tokens: 64
  keep_clause_whole: true
breadcrumb:
  prepend_title_path: true
  separator: " > "
parent_child:
  match: child_chunks        # 256 tok, precise
  return: parent_section     # 1.0–1.6k tok, whole facts
reindex:
  on_strategy_change: version_stamp
  generation: "2026.11"
  alias_swap_after_backfill: true
  mixed_generation_reads: false
dedupe:
  key: [doc_id, section_id]`,
  },
  'late-chunking-text': {
    lang: 'text',
    title: 'Late chunking (encode once, pool after)',
    code: `doc_text = load("warranty_policy.md")                 # 3,140 tok
h_all    = embedder.encode(doc_text)                  # ONE forward pass
per_tok  = h_all.token_embeddings                     # document-aware
chunks   = split(doc_text, structure="section")       # boundaries later
vectors  = [mean_pool(per_tok[c]) for c in chunks]
for v, chunk in zip(vectors, chunks):
    index.upsert(v, meta={doc_id, section_id, generation: "2026.11"})`,
  },
  'drift-gate-yaml': {
    lang: 'yaml',
    title: 'Drift gate after re-index',
    code: `drift_gate:
  suite: warranty_claims_v3        # 240 claims, same set pre/post
  metrics:
    missed_exception_rate: {before: 0.18, after: 0.04, max: 0.06}
    citation_recall: {before: 0.71, after: 0.94, min: 0.90}
    duplicate_topk_ratio: {after: 0.07, max: 0.10}
  on_fail: block_release`,
  },
};

// ---------- lesson export ----------

export const lesson: Lesson = {
  id: 'chunking-strategy-drift',
  title: 'Chunking Strategy Drift & Late Chunking',
  minutes: 12,
  difficulty: 'intermediate',
  blurb:
    'Fixed windows split facts; late chunking keeps sentences whole.',
  prereqs: ['rag-hybrid-drift'],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [
    source('qdrant-hybrid'),
    source('weaviate-hybrid'),
    source('lewis-rag-2020'),
    source('langextract'),
    source('lost-in-middle'),
    source('vllm-mp'),
  ],
  checkpointQuestion: {
    prompt:
      'You move from fixed 512-token windows to structure-aware parent-child chunking with late chunking. What must happen before the new setup can serve production queries?',
    options: [
      'Nothing — the query embedder is unchanged, so the old index still works',
      'Version-stamp a new index generation, re-encode every unit, swap the alias atomically, and re-run the drift gate',
      'Lower the score cutoff so the dropped exception chunk can still be recalled',
      'Increase overlap to 30% so chunks cover each other again',
    ],
    correctIndex: 1,
    explanation:
      'Chunking and pooling changes produce embeddings that are not comparable with the old space, so the corpus must be re-indexed under a new generation id with no mixed reads; the gate then proves missed-exception and citation metrics did not regress.',
  },
};
