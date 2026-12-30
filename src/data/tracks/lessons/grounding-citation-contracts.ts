// Exemplar lesson: grounding-citation-contracts — "Grounding & Citation Contracts".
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

function query(state?: NodeState, sublabel?: string): SceneNode {
  return node('query', 'message', 'User Query', 24, 190, 150, 64, {
    sublabel: sublabel ?? 'refund + warranty',
    state,
  });
}

function retriever(state?: NodeState, sublabel?: string): SceneNode {
  return node('retriever', 'retriever', 'Retriever', 260, 120, 190, 64, {
    sublabel: sublabel ?? 'top-k hybrid',
    state,
  });
}

function sourceNode(state?: NodeState, sublabel?: string): SceneNode {
  return node('source', 'cache', 'KB · policy docs', 260, 240, 190, 110, {
    sublabel: sublabel ?? 'chunks + metadata',
    state,
  });
}

function answer(state?: NodeState, sublabel?: string): SceneNode {
  return node('answer', 'message', 'Answer', 520, 120, 190, 64, {
    sublabel: sublabel ?? 'draft',
    state,
  });
}

function verifier(state?: NodeState, sublabel?: string): SceneNode {
  return node('verifier', 'judge', 'Verifier', 520, 240, 190, 64, {
    sublabel: sublabel ?? 'citation check',
    state,
  });
}

function gate(state?: NodeState, sublabel?: string): SceneNode {
  return node('gate', 'checkpoint', 'Answer Gate', 760, 180, 170, 64, {
    sublabel: sublabel ?? 'ship / block',
    state,
  });
}

// ---------- edges ----------

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-q-retr', 'query', 'retriever', 'retrieval'),
    edge('e-retr-src', 'retriever', 'source', 'retrieval', { label: 'fetch' }),
    edge('e-retr-ans', 'retriever', 'answer', 'retrieval', { label: 'context' }),
    edge('e-ans-verify', 'answer', 'verifier', 'citation', { label: 'claims' }),
    edge('e-src-verify', 'source', 'verifier', 'citation', { label: 'resolve' }),
    edge('e-verify-gate', 'verifier', 'gate', 'checkpoint', { label: 'verdict' }),
  ];
}

// ---------- per-step scenes ----------

function s1(): SceneSpec {
  return scene(
    [query('active'), retriever('idle'), sourceNode('idle'), answer('conflict', 'uncited'), verifier('idle', 'off'), gate('idle', 'not wired')],
    patch(baseEdges(), 'e-retr-ans', { state: 'conflict' }),
    [],
    callout(
      40,
      356,
      'The answer reads confidently — and cites nothing.\nTrust collapses after the first invented policy number.\nThere is no verifier, and no gate behind it.',
      'error',
    ),
  );
}

function s2(): SceneSpec {
  return scene(
    [query('active'), retriever('idle'), sourceNode('idle'), answer('conflict', 'decorative'), verifier('idle', 'off'), gate('idle', 'not wired')],
    patchMany(baseEdges(), { 'e-ans-verify': { state: 'dashed' }, 'e-verify-gate': { state: 'dashed' } }),
    [],
    callout(
      40,
      356,
      "A citation that doesn't resolve is decoration.\n'Per policy §4.2' — which doc, which version, which span?\nThe KB still indexes the retired v1.9 next to v2.3.",
      'warn',
    ),
  );
}

function s3(): SceneSpec {
  return scene(
    [query('active'), retriever('active'), sourceNode('active'), answer('active'), verifier('active', 'contract v2'), gate('idle', 'wired')],
    patchMany(baseEdges(), {
      'e-q-retr': { state: 'active' },
      'e-retr-ans': { state: 'active' },
      'e-ans-verify': { state: 'active' },
    }),
    [tok('t-contract', '{doc,§,ver,span}', 470, 150, 'write', 'moving')],
    callout(
      40,
      356,
      'Contract: every claim carries {doc_id, section, version, span_quote}.\nThe verifier resolves each citation against the retrieved set.\nFailure policy: cut the claim, never weaken the verifier.',
      'info',
    ),
  );
}

function s4(): SceneSpec {
  return scene(
    [query('active'), retriever('active', 'stamps metadata'), sourceNode('mutated', 'doc_id · § · version'), answer('active'), verifier('active'), gate('idle')],
    patchMany(baseEdges(), {
      'e-retr-src': { state: 'active' },
      'e-retr-ans': { state: 'active' },
    }),
    [tok('t-stamp', 'chunk meta', 465, 272, 'read', 'moving')],
    callout(
      40,
      356,
      'Retrieval does the stamping: each chunk enters context already\nlabelled doc_id + section + version. No stamp → no quote → no claim.\nAn ungrounded passage cannot even reach the generator.',
      'info',
    ),
  );
}

function s5(): SceneSpec {
  return scene(
    [query('active'), retriever('hit'), sourceNode('hit'), answer('active', 'spans forced'), verifier('active', 'exact-span mode'), gate('idle')],
    patchMany(baseEdges(), {
      'e-ans-verify': { state: 'active' },
      'e-src-verify': { state: 'active' },
    }),
    [tok('t-span', '…5 business days…', 640, 210, 'read', 'moving')],
    callout(
      40,
      356,
      'Span quotes are forced, not requested: the model must copy text\nverbatim from a chunk, and the verifier compares the copy.\nProvider citation APIs return span-level citations to check.',
      'ok',
    ),
  );
}

function s6(): SceneSpec {
  return scene(
    [query(), retriever('hit'), sourceNode('hit'), answer('hit', 'single source · grounded'), verifier('hit', '4/4 resolve'), gate('hit', 'pass')],
    patchMany(baseEdges(), {
      'e-ans-verify': { state: 'active' },
      'e-src-verify': { state: 'active' },
      'e-verify-gate': { state: 'active' },
    }),
    [tok('t-ok', 'verdict ✓', 735, 212, 'write', 'done')],
    callout(
      40,
      356,
      'Simple case: one doc answers it. Every claim cites kb-221 §4.2 v2.3,\nspans resolve, numbers match, gate passes. Groundedness is now\nan auditable property: quote → resolve → ship.',
      'ok',
    ),
  );
}

function s7(): SceneSpec {
  return scene(
    [query(), retriever('hit'), sourceNode('hit'), answer('conflict', 'paraphrase only'), verifier('conflict', 'strict: 3/4'), gate('idle', 'retry')],
    patchMany(baseEdges(), { 'e-ans-verify': { state: 'conflict' } }),
    [tok('t-cut', 'claim cut', 640, 210, 'flush', 'blocked')],
    callout(
      40,
      356,
      'The same facts, rewritten: "about a week" is true here but matches\nno span — the strict verifier cuts it while the exact quote passes.\nLoose matching is the escape hatch paraphrase drift rides through.',
      'warn',
    ),
  );
}

function s8(): SceneSpec {
  return scene(
    [query(), retriever('hit'), sourceNode('hit'), answer('mutated', '"5–7 days" invented'), verifier('active', 'numbers: 1 span short'), gate('idle')],
    patchMany(baseEdges(), { 'e-src-verify': { state: 'active' } }),
    [tok('t-num', 'figure 5–7', 585, 212, 'query', 'waiting')],
    callout(
      40,
      356,
      'Coverage rule: every figure needs its own span. The answer writes\n"5–7 days" while the source says 5 — the claim fails the gate.\nLangExtract grounds every extracted value to a verbatim span.',
      'warn',
    ),
  );
}

function s9(): SceneSpec {
  return scene(
    [query(), retriever('conflict', 'v2.3 + retired v1.9 in top-k'), sourceNode('conflict', 'same §4.2 · two versions'), answer('conflict', 'cites v1.9 figure'), verifier('active', 'supersede rule'), gate('idle', 'held')],
    patchMany(baseEdges(), {
      'e-retr-src': { state: 'conflict' },
      'e-src-verify': { state: 'conflict' },
    }),
    [tok('t-stale', 'stale cite', 465, 300, 'read', 'blocked')],
    callout(
      40,
      356,
      'Top-k returns warranty §4.2 at v2.3 and at the retired v1.9 — and\nthe claim quotes v1.9. Superseding version wins, conflict flag raised.\nA stale citation is a grounding bug, not a ranking accident.',
      'error',
    ),
  );
}

function s10(): SceneSpec {
  return scene(
    [query(), retriever('active'), sourceNode('conflict'), answer('conflict', 'blocked'), verifier('conflict', 'unresolvable §4.3'), gate('conflict', 'BLOCKED')],
    patchMany(baseEdges(), {
      'e-ans-verify': { state: 'conflict' },
      'e-src-verify': { state: 'conflict' },
      'e-verify-gate': { state: 'conflict' },
    }),
    [tok('t-block', 'hold', 745, 212, 'flush', 'blocked')],
    callout(
      40,
      356,
      "The verifier can't resolve 'policy §4.3' in the retrieved set.\nThe answer is held and regenerated — never shipped with a\ndecorative citation, and the verifier is never loosened to pass.",
      'error',
    ),
  );
}

function s11(): SceneSpec {
  return scene(
    [query(), retriever('idle', 'no relevant chunks'), sourceNode('idle'), answer('hit', 'refused → handoff'), verifier('hit', 'refusal = grounded'), gate('hit', 'pass (refusal)')],
    patchMany(baseEdges(), {
      'e-retr-src': { state: 'dashed' },
      'e-ans-verify': { state: 'active' },
      'e-verify-gate': { state: 'active' },
    }),
    [tok('t-handoff', 'to human', 720, 150, 'tool-req', 'moving')],
    callout(
      40,
      356,
      'The user asks about an order the KB cannot ground. The contract\nfires the no-evidence path: refuse, hand off with the reason, log it.\nA refusal with provenance is a successful grounded response.',
      'ok',
    ),
  );
}

function s12(): SceneSpec {
  return scene(
    [query(), retriever('hit'), sourceNode('hit'), answer('hit', '4/4 spans resolve'), verifier('hit', 'coverage ✓'), gate('hit', 'released w/ citations')],
    patchMany(baseEdges(), {
      'e-ans-verify': { state: 'active' },
      'e-src-verify': { state: 'active' },
      'e-verify-gate': { state: 'active' },
    }),
    [],
    callout(
      40,
      356,
      'Decision rule: retrieve → stamp → quote → verify → answer.\nShip only when every claim (and every number) resolves to a span;\notherwise cut, block, or hand off — and record the verdict.',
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
    id: 'gc-01',
    beat: 'problem',
    label: 'Uncited confidence',
    description:
      'The answer reads confidently and cites nothing. Trust collapses after the first invented policy number, and there is no way to audit the claim afterwards.',
    codeRef: { snippetId: 'citation-contract', highlightLines: [1, 2, 3] },
    metrics: { tokensIn: 1100, estCostUsd: 0.005, latencyMs: 1300 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Ungrounded outputs map to OWASP LLM01 (information disclosure / hallucination leakage) — the model fabricates policy text the system then acts on.',
        sourceId: 'owasp-llm-top10',
      },
    ],
  },
  {
    id: 'gc-02',
    beat: 'problem',
    label: 'Decorative citations',
    description:
      "A citation that doesn't resolve is decoration: 'Per policy §4.2' names no doc, no version, no span. The KB still indexes the retired v1.9 beside v2.3, so even a real-looking cite can be stale.",
    codeRef: { snippetId: 'citation-contract', highlightLines: [4, 5, 6, 7] },
    metrics: { tokensIn: 500, estCostUsd: 0.002 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Provider citation APIs return span-level citations computed against the served documents — mechanically validatable, unlike a model-authored reference.',
        sourceId: 'anthropic-citations',
      },
    ],
  },
  {
    id: 'gc-03',
    beat: 'technique',
    label: 'The contract',
    description:
      'Every claim carries {doc_id, section, version, span_quote}. The verifier resolves each citation against the retrieved set; on failure the claim is cut and regenerated — the verifier is never weakened.',
    codeRef: { snippetId: 'citation-contract', highlightLines: [5, 6, 7, 8, 12, 13] },
    metrics: { toolCalls: 1, estCostUsd: 0.002, latencyMs: 400 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Verification is a graph node, so every claim, citation, and verdict is checkpointed and replayable in the thread state.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'gc-04',
    beat: 'technique',
    label: 'Retrieval does the stamping',
    description:
      'Grounding starts before generation: retrieval attaches doc_id + section + version to every chunk, and chunks without a complete stamp are dropped from context. A claim can only cite what the pipeline vouches for.',
    codeRef: { snippetId: 'grounding-policy', highlightLines: [2, 3, 4] },
    metrics: { toolCalls: 1, latencyMs: 120 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Vector stores keep chunk metadata alongside vectors, so version filters run inside the query on your own stack.',
        sourceId: 'qdrant-hybrid',
      },
      {
        runtime: 'hosted-api',
        summary:
          'Hybrid search APIs filter on metadata (doc_id, version) while fusing lexical and dense scores.',
        sourceId: 'weaviate-hybrid',
      },
    ],
  },
  {
    id: 'gc-05',
    beat: 'technique',
    label: 'Force the span quote',
    description:
      'Span quotes are enforced, not requested: the contract demands text copied verbatim from a stamped chunk. The verifier compares the copy against the source, so a citation cannot be a guess.',
    codeRef: { snippetId: 'citation-contract', highlightLines: [8, 14] },
    metrics: { tokensIn: 600, estCostUsd: 0.003, latencyMs: 500 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'The citations API returns exact start/end character locations per citation — the same equality check the verifier performs.',
        sourceId: 'anthropic-citations',
      },
    ],
  },
  {
    id: 'gc-06',
    beat: 'insight',
    label: 'Grounded pass: quote → resolve → ship',
    description:
      'With one document answering the question, every claim cites kb-221 §4.2 v2.3, all spans resolve, all numbers match, and the gate passes. Groundedness becomes an auditable property instead of a vibes rating.',
    codeRef: { snippetId: 'chunk-table', highlightLines: [1, 5] },
    metrics: { toolCalls: 1, latencyMs: 80 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'RAG is exactly this shape: parametric generation conditioned on retrieved evidence, with the evidence kept inspectable end to end.',
        sourceId: 'lewis-rag-2020',
      },
    ],
  },
  {
    id: 'gc-07',
    beat: 'insight',
    label: 'Paraphrase fails strict, exact passes',
    description:
      'The same facts restated as "refunds take about a week" happen to be true — but match no span, so the strict verifier cuts the claim while the exact quote passes. Fuzzy match tolerance is the escape hatch paraphrase drift rides through.',
    codeRef: { snippetId: 'grounding-policy', highlightLines: [6] },
    metrics: { toolCalls: 1, estCostUsd: 0.002, latencyMs: 300 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Citation validity is computed by matching the quoted text against document character ranges — paraphrases simply do not match.',
        sourceId: 'anthropic-citations',
      },
    ],
  },
  {
    id: 'gc-08',
    beat: 'insight',
    label: 'Every figure needs a span',
    description:
      'Coverage rule: numeric claims are verified one by one. The answer narrates "5–7 days" while the grounded source says 5 — the claim fails the figure-coverage gate even though its citation resolves.',
    codeRef: { snippetId: 'citation-contract', highlightLines: [11] },
    metrics: { toolCalls: 1, tokensIn: 400, estCostUsd: 0.002, latencyMs: 260 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'LangExtract grounds every extracted value (dates, amounts, IDs) to verbatim evidence spans; ungrounded values are rejected, not rounded.',
        sourceId: 'langextract',
      },
    ],
  },
  {
    id: 'gc-09',
    beat: 'case',
    label: 'Stale version conflict',
    description:
      'Top-k returns warranty §4.2 twice: v2.3 and the retired v1.9. The draft cites the v1.9 figure. The resolver applies the superseding-version rule, raises the conflict flag, and rejects the stale citation.',
    codeRef: { snippetId: 'chunk-table', highlightLines: [2, 4, 6] },
    metrics: { toolCalls: 2, tokensIn: 900, estCostUsd: 0.004, latencyMs: 800 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Version-aware metadata filters (and hybrid scoring that mixes exact policy terms) let retrieval prefer the superseding doc instead of surfacing both.',
        sourceId: 'qdrant-hybrid',
      },
    ],
  },
  {
    id: 'gc-10',
    beat: 'case',
    label: 'Verifier blocks the answer',
    description:
      'A claim cites "policy §4.3", which is not in the retrieved set at all. The contract cuts the claim, the answer is held for regeneration — shipped with decorations or silently loosened verifiers are both off the table.',
    codeRef: { snippetId: 'citation-contract', highlightLines: [14, 15, 16] },
    metrics: { toolCalls: 1, latencyMs: 450 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'On a hosted API the failing claim is regenerated against the same retrieved evidence; only verifiably grounded spans may re-enter the answer.',
        sourceId: 'lewis-rag-2020',
      },
    ],
  },
  {
    id: 'gc-11',
    beat: 'case',
    label: 'Refusal as a success',
    description:
      'A question about order A-9911 has no grounding evidence in the KB. Instead of answering, the contract fires the no-evidence path: refuse, hand off to a human with the reason, and log it. Skipping an ungrounded ~400-token generation lowers output cost.',
    codeRef: { snippetId: 'grounding-policy', highlightLines: [12, 13, 14] },
    metrics: { toolCalls: 1, tokensIn: 300, estCostUsd: -0.003, latencyMs: 200 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Refusal-with-handoff is the RAG design intent: when retrieval finds no support, the system abstains instead of trusting parametric memory.',
        sourceId: 'lewis-rag-2020',
      },
      {
        runtime: 'agent-runtime',
        summary:
          'The no-evidence branch is an explicit graph edge, so the handoff (with its reason payload) is auditable in thread state.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'gc-12',
    beat: 'recap',
    label: 'Verdict recap: ship / block',
    description:
      'The run sheet: grounded answers ship with resolvable span citations; stale and paraphrased claims get cut; numbers without spans fail coverage; ungroundable questions become refusals. The verdict itself is recorded as an artifact.',
    codeRef: { snippetId: 'grounding-policy', highlightLines: [15, 16, 17] },
    metrics: {},
  },
];

// ---------- snippets ----------

const snippets: Lesson['snippets'] = {
  'citation-contract': {
    lang: 'json',
    title: 'Citation contract (answer.v2)',
    code: `{
  "claims": [{
    "text": "Warranty refunds are processed in 5 business days",
    "citation": {
      "doc_id": "kb-221",
      "section": "4.2",
      "version": "2.3",
      "span_quote": "…refunds process within 5 business days…"
    }
  }],
  "numeric_claims": "every figure must carry its own span_quote",
  "verifier": "resolve(doc_id, section, version) ∈ retrieved_set",
  "force_span_quote": true,
  "on_fail": "cut_claim_and_regenerate",
  "on_no_evidence": "refuse_and_handoff_human",
  "on_unresolvable": "block_answer"
}`,
  },
  'grounding-policy': {
    lang: 'yaml',
    title: 'Grounding policy',
    code: `grounding:
  require_retrieval_stamp: [doc_id, section, version]
  drop_unstamped_chunks: true
  force_span_quote: exact   # paraphrase fails strict verify
strictness:
  span_match: exact_literal
supersede:
  key: doc_id + section
  on_version_conflict: latest_wins_and_flag
coverage:
  numeric_claims: every_figure_needs_span
no_evidence:
  action: refuse_and_handoff
  counts_as: grounded_success
verdict_log:
  ship_when: all_claims_resolve
  block_when: unresolvable_citation`,
  },
  'chunk-table': {
    lang: 'text',
    title: 'Retrieved set (top-k · policy corpus)',
    code: `kb-221 §4.2 v2.3   "…refunds process within 5 business days…"
kb-221 §4.2 v1.9   "…refunds issue within 14 calendar days…" [RETIRING]
kb-118 §2.1 v7     "warranty covers parts and labor"
conflict: same doc_id §4.2 · two versions → supersede rule + flag
resolved: claim quotes 5 business days → v2.3 span → PASS
rejected: claim quotes 14 calendar days → stale v1.9 → CONFLICT
rejected: "5–7 days" figure → no span → coverage FAIL`,
  },
};

// ---------- lesson export ----------

export const lesson: Lesson = {
  id: 'grounding-citation-contracts',
  title: 'Grounding & Citation Contracts',
  minutes: 11,
  difficulty: 'foundational',
  blurb: 'Span quotes, version stamps, and a verifier that blocks unresolvable citations.',
  prereqs: ['rag-hybrid-drift'],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [
    source('anthropic-citations'),
    source('lewis-rag-2020'),
    source('langextract'),
    source('weaviate-hybrid'),
    source('qdrant-hybrid'),
    source('owasp-llm-top10'),
    source('langgraph-memory'),
  ],
  checkpointQuestion: {
    prompt: 'A generated claim cites "policy §4.2" but the verifier cannot resolve it in the retrieved set. What happens?',
    options: [
      'The answer ships with the citation as-is',
      'The verifier is bypassed and the claim is logged',
      'The claim is cut (and the answer regenerated or blocked)',
      'The retrieval threshold is lowered to find §4.2',
    ],
    correctIndex: 2,
    explanation:
      'The contract cuts claims that fail verification — the verifier is never weakened to make an answer pass, and unresolvable cases hold or hand off instead of shipping decoration.',
  },
};
