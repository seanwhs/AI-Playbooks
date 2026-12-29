// Stub lesson (§7.2): grounding-citation-contracts — "Grounding & Citation Contracts".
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
  return node('query', 'message', 'User Query', 24, 190, 150, 64, { state });
}

function retriever(state?: NodeState): SceneNode {
  return node('retriever', 'retriever', 'Retriever', 260, 120, 190, 64, { sublabel: 'top-k', state });
}

function sourceNode(state?: NodeState): SceneNode {
  return node('source', 'cache', 'KB · v2.3', 260, 240, 190, 64, { sublabel: 'chunks + metadata', state });
}

function answer(state?: NodeState, sublabel?: string): SceneNode {
  return node('answer', 'message', 'Answer', 520, 120, 190, 64, { sublabel: sublabel ?? 'draft', state });
}

function verifier(state?: NodeState, sublabel?: string): SceneNode {
  return node('verifier', 'judge', 'Verifier', 520, 240, 190, 64, { sublabel: sublabel ?? 'citation check', state });
}

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-q-retr', 'query', 'retriever', 'retrieval'),
    edge('e-retr-src', 'retriever', 'source', 'retrieval'),
    edge('e-retr-ans', 'retriever', 'answer', 'retrieval', { label: 'context' }),
    edge('e-ans-verify', 'answer', 'verifier', 'citation', { label: 'claims' }),
    edge('e-src-verify', 'source', 'verifier', 'citation', { label: 'resolve' }),
  ];
}

function s1(): SceneSpec {
  return scene(
    [query('active'), retriever('idle'), sourceNode('idle'), answer('conflict'), verifier()],
    patch(baseEdges(), 'e-retr-ans', { state: 'conflict' }),
    [],
    callout(
      40,
      356,
      'The answer reads confidently — and cites nothing.\nTrust collapses after the first invented policy number.',
      'error',
    ),
  );
}

function s2(): SceneSpec {
  return scene(
    [query('active'), retriever('idle'), sourceNode('idle'), answer('conflict', 'uncited'), verifier('idle', 'off')],
    patch(baseEdges(), 'e-ans-verify', { state: 'dashed' }),
    [],
    callout(
      40,
      356,
      "A citation that doesn't resolve is decoration.\n'Per policy §4.2' — which §4.2, of which version?",
      'warn',
    ),
  );
}

function s3(): SceneSpec {
  return scene(
    [query('active'), retriever('active'), sourceNode('active'), answer('active'), verifier('active')],
    patchMany(baseEdges(), { 'e-q-retr': { state: 'active' }, 'e-retr-ans': { state: 'active' }, 'e-ans-verify': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      'Contract: every claim carries {source_id, version, span_quote}.\nThe verifier resolves each citation against the retrieved set.',
      'info',
    ),
  );
}

function s4(): SceneSpec {
  return scene(
    [query(), retriever('active'), sourceNode('active'), answer('hit'), verifier('hit')],
    patchMany(baseEdges(), { 'e-ans-verify': { state: 'active' }, 'e-src-verify': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      'Span quotes, not URLs: the model must quote the retrieved text.\nUnresolvable citation → the claim is cut, not the verifier.',
      'ok',
    ),
  );
}

function s5(): SceneSpec {
  return scene(
    [query(), retriever('hit'), sourceNode('hit'), answer('hit', 'grounded'), verifier('hit', '4/4 resolve')],
    patchMany(baseEdges(), { 'e-ans-verify': { state: 'active' }, 'e-src-verify': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      'Decision rule: retrieve → quote → verify → answer,\nand block the answer when a citation cannot resolve.',
      'ok',
    ),
  );
}

function s5case(): SceneSpec {
  return scene(
    [query(), retriever('active'), sourceNode('conflict'), answer('conflict', 'blocked'), verifier('conflict', 'unresolvable')],
    patchMany(baseEdges(), { 'e-ans-verify': { state: 'conflict' }, 'e-src-verify': { state: 'conflict' } }),
    [],
    callout(
      40,
      356,
      "The verifier could not resolve 'policy §4.2' in the retrieved set.\nThe claim is cut; the answer is regenerated or blocked.",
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
    id: 'gc-01',
    beat: 'problem',
    label: 'Uncited confidence',
    description:
      'The answer reads confidently and cites nothing. Trust collapses after the first invented policy number.',
    codeRef: { snippetId: 'citation-contract', highlightLines: [1, 2, 3] },
    metrics: { tokensIn: 1100, estCostUsd: 0.005, latencyMs: 1300 },
  },
  {
    id: 'gc-02',
    beat: 'problem',
    label: 'Decorative citations',
    description:
      "A citation that doesn't resolve is decoration: 'Per policy §4.2' names no version and no span.",
    codeRef: { snippetId: 'citation-contract', highlightLines: [4, 5, 6] },
    metrics: { tokensIn: 500, estCostUsd: 0.002 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary: 'Provider citations APIs return span-level citations you can validate mechanically.',
        sourceId: 'anthropic-citations',
      },
    ],
  },
  {
    id: 'gc-03',
    beat: 'technique',
    label: 'The contract',
    description:
      'Every claim carries {source_id, version, span_quote}; the verifier resolves each citation against the retrieved set.',
    codeRef: { snippetId: 'citation-contract', highlightLines: [7, 8, 9, 10, 11] },
    metrics: { toolCalls: 1, estCostUsd: 0.002, latencyMs: 400 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary: 'Store chunk metadata alongside vectors so citations resolve on your own stack.',
        sourceId: 'qdrant-hybrid',
      },
    ],
  },
  {
    id: 'gc-04',
    beat: 'insight',
    label: 'Quote, then verify',
    description:
      'The model must quote the retrieved span verbatim; an unresolvable citation cuts the claim, not the verifier.',
    codeRef: { snippetId: 'citation-contract', highlightLines: [12, 13] },
    metrics: { tokensIn: 600, estCostUsd: 0.003, latencyMs: 500 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary: 'Verification is a graph node, so every verdict is replayable and logged.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'gc-05',
    beat: 'case',
    label: 'Unresolvable citation',
    description:
      'The verifier could not resolve a citation against the retrieved set, so the claim is cut and the answer is regenerated or blocked outright.',
    codeRef: { snippetId: 'citation-contract', highlightLines: [12, 13] },
    metrics: { toolCalls: 1, estCostUsd: 0.002, latencyMs: 450 },
  },
  {
    id: 'gc-06',
    beat: 'recap',
    label: 'Grounding decision rule',
    description:
      'Retrieve, quote, verify, answer — and block the answer when a citation cannot resolve.',
    codeRef: { snippetId: 'citation-contract', highlightLines: [13] },
    metrics: {},
  },
];

const snippets: Lesson['snippets'] = {
  'citation-contract': {
    lang: 'json',
    title: 'Citation contract (answer.v2)',
    code: `{
  "claims": [{
    "text": "Warranty refunds are processed in 5 business days",
    "citation": {
      "source_id": "kb-221",
      "version": "2.3",
      "span_quote": "…refunds process within 5 business days…"
    }
  }],
  "verifier": "resolve(source_id, version) ∈ retrieved_set",
  "on_fail": "cut_claim_and_regenerate",
  "on_unresolvable": "block_answer"
}`,
  },
};

export const lesson: Lesson = {
  id: 'grounding-citation-contracts',
  title: 'Grounding & Citation Contracts',
  minutes: 5,
  difficulty: 'foundational',
  blurb: 'Span quotes, version stamps, and a verifier that blocks unresolvable citations.',
  stub: true,
  prereqs: [],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [source('anthropic-citations'), source('lewis-rag-2020'), source('qdrant-hybrid'), source('langgraph-memory')],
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
      'The contract cuts claims that fail verification — the verifier is never weakened to make an answer pass.',
  },
};
