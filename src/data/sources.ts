// Canonical primary-source registry — Master Prompt v2.0 §0.6.
// Every lesson cites a subset of this registry by id; Gate V7 verifies
// coverage. `accessedAt` reflects the date links were verified for this build.

import type { RuntimeId, SourceLink } from './types';

export type SourceCategory =
  | 'provider-docs'
  | 'serving-docs'
  | 'agent-runtime-docs'
  | 'security'
  | 'papers'
  | 'evals';

export interface RegistryEntry extends SourceLink {
  category: SourceCategory;
}

const ALL: RuntimeId[] = ['hosted-api', 'open-weights', 'agent-runtime'];

export const SOURCE_REGISTRY: RegistryEntry[] = [
  {
    id: 'anthropic-prompt-caching',
    title: 'Reduce costs with prompt caching',
    authorOrOrg: 'Anthropic',
    url: 'https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching',
    sectionOrDoc: 'Build with Claude → Prompt caching',
    accessedAt: '2026-12-29',
    scope: ['hosted-api'],
    category: 'provider-docs',
  },
  {
    id: 'anthropic-context-windows',
    title: 'Context windows',
    authorOrOrg: 'Anthropic',
    url: 'https://docs.anthropic.com/en/docs/build-with-claude/context-windows',
    sectionOrDoc: 'Build with Claude → Context windows',
    accessedAt: '2026-12-29',
    scope: ['hosted-api'],
    category: 'provider-docs',
  },
  {
    id: 'anthropic-tool-use',
    title: 'Tool use (function calling)',
    authorOrOrg: 'Anthropic',
    url: 'https://docs.anthropic.com/en/docs/build-with-claude/tool-use',
    sectionOrDoc: 'Build with Claude → Tool use',
    accessedAt: '2026-12-29',
    scope: ['hosted-api'],
    category: 'provider-docs',
  },
  {
    id: 'anthropic-citations',
    title: 'Citations',
    authorOrOrg: 'Anthropic',
    url: 'https://docs.anthropic.com/en/docs/build-with-claude/citations',
    sectionOrDoc: 'Build with Claude → Citations',
    accessedAt: '2026-12-29',
    scope: ['hosted-api'],
    category: 'provider-docs',
  },
  {
    id: 'openai-structured-outputs',
    title: 'Structured Outputs',
    authorOrOrg: 'OpenAI',
    url: 'https://platform.openai.com/docs/guides/structured-outputs',
    sectionOrDoc: 'Guides → Structured outputs',
    accessedAt: '2026-12-29',
    scope: ['hosted-api'],
    category: 'provider-docs',
  },
  {
    id: 'gemini-context-caching',
    title: 'Context caching',
    authorOrOrg: 'Google',
    url: 'https://ai.google.dev/gemini-api/docs/caching',
    sectionOrDoc: 'Gemini API → Caching',
    accessedAt: '2026-12-29',
    scope: ['hosted-api'],
    category: 'provider-docs',
  },
  {
    id: 'anthropic-context-engineering',
    title: 'Effective context engineering for AI agents',
    authorOrOrg: 'Anthropic',
    url: 'https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents',
    sectionOrDoc: 'Engineering blog',
    accessedAt: '2026-12-29',
    scope: ['hosted-api', 'agent-runtime'],
    category: 'papers',
  },
  {
    id: 'vllm-prefix-caching',
    title: 'Automatic prefix caching',
    authorOrOrg: 'vLLM',
    url: 'https://docs.vllm.ai/en/latest/features/automatic_prefix_caching.html',
    sectionOrDoc: 'Features → Automatic prefix caching',
    accessedAt: '2026-12-29',
    scope: ['open-weights'],
    category: 'serving-docs',
  },
  {
    id: 'vllm-structured-outputs',
    title: 'Structured outputs (guided decoding)',
    authorOrOrg: 'vLLM',
    url: 'https://docs.vllm.ai/en/latest/features/structured_outputs.html',
    sectionOrDoc: 'Features → Structured outputs',
    accessedAt: '2026-12-29',
    scope: ['open-weights'],
    category: 'serving-docs',
  },
  {
    id: 'pagedattention-paper',
    title: 'Efficient Memory Management for Large Language Model Serving with PagedAttention',
    authorOrOrg: 'Kwon et al.',
    url: 'https://arxiv.org/abs/2309.06180',
    sectionOrDoc: 'SOSP 2023',
    accessedAt: '2026-12-29',
    scope: ['open-weights'],
    category: 'papers',
  },
  {
    id: 'langgraph-memory',
    title: 'Memory (thread state, trimming, summarization, checkpoints)',
    authorOrOrg: 'LangChain',
    url: 'https://langchain-ai.github.io/langgraph/concepts/memory/',
    sectionOrDoc: 'LangGraph concepts → Memory',
    accessedAt: '2026-12-29',
    scope: ['agent-runtime'],
    category: 'agent-runtime-docs',
  },
  {
    id: 'temporal-activities',
    title: 'Activities (retries, backoff, heartbeats, durable execution)',
    authorOrOrg: 'Temporal',
    url: 'https://docs.temporal.io/activities',
    sectionOrDoc: 'Temporal docs → Activities',
    accessedAt: '2026-12-29',
    scope: ['agent-runtime'],
    category: 'agent-runtime-docs',
  },
  {
    id: 'mcp-tools',
    title: 'Tools (Model Context Protocol specification)',
    authorOrOrg: 'Anthropic / MCP maintainers',
    url: 'https://modelcontextprotocol.io/docs/concepts/tools',
    sectionOrDoc: 'MCP docs → Concepts → Tools',
    accessedAt: '2026-12-29',
    scope: ['agent-runtime'],
    category: 'agent-runtime-docs',
  },
  {
    id: 'weaviate-hybrid',
    title: 'Hybrid search (BM25 + dense fusion)',
    authorOrOrg: 'Weaviate',
    url: 'https://docs.weaviate.io/weaviate/concepts/search/hybrid-search',
    sectionOrDoc: 'Concepts → Search → Hybrid',
    accessedAt: '2026-12-29',
    scope: ['hosted-api', 'open-weights'],
    category: 'serving-docs',
  },
  {
    id: 'qdrant-hybrid',
    title: 'Hybrid (sparse + dense) search and metadata filtering',
    authorOrOrg: 'Qdrant',
    url: 'https://qdrant.tech/articles/hybrid-search/',
    sectionOrDoc: 'Qdrant articles',
    accessedAt: '2026-12-29',
    scope: ['open-weights'],
    category: 'serving-docs',
  },
  {
    id: 'lewis-rag-2020',
    title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
    authorOrOrg: 'Lewis et al.',
    url: 'https://arxiv.org/abs/2005.11401',
    sectionOrDoc: 'NeurIPS 2020',
    accessedAt: '2026-12-29',
    scope: ALL,
    category: 'papers',
  },
  {
    id: 'react-2023',
    title: 'ReAct: Synergizing Reasoning and Acting in Language Models',
    authorOrOrg: 'Yao et al.',
    url: 'https://arxiv.org/abs/2210.03629',
    sectionOrDoc: 'ICLR 2023',
    accessedAt: '2026-12-29',
    scope: ALL,
    category: 'papers',
  },
  {
    id: 'owasp-llm-top10',
    title: 'OWASP Top 10 for LLM Applications (2025)',
    authorOrOrg: 'OWASP GenAI Security Project',
    url: 'https://genai.owasp.org/llm-top-10/',
    sectionOrDoc: 'LLM Top 10 (incl. excessive agency, unbounded consumption)',
    accessedAt: '2026-12-29',
    scope: ALL,
    category: 'security',
  },
  {
    id: 'helm',
    title: 'Holistic Evaluation of Language Models',
    authorOrOrg: 'Stanford CRFM',
    url: 'https://crfm.stanford.edu/helm/',
    sectionOrDoc: 'HELM methodology',
    accessedAt: '2026-12-29',
    scope: ALL,
    category: 'evals',
  },
  {
    id: 'swebench',
    title: 'SWE-bench: Can Language Models Resolve Real-World GitHub Issues?',
    authorOrOrg: 'Jimenez et al.',
    url: 'https://www.swebench.com/',
    sectionOrDoc: 'Benchmark & harness',
    accessedAt: '2026-12-29',
    scope: ALL,
    category: 'evals',
  },
];

const BY_ID = new Map(SOURCE_REGISTRY.map((s) => [s.id, s]));

/** Registry lookup with a type-narrowing guard for lesson authors. */
export function source(id: string): SourceLink {
  const found = BY_ID.get(id);
  if (!found) throw new Error(`Unknown source id: ${id}`);
  const { category: _category, ...link } = found;
  return link;
}
