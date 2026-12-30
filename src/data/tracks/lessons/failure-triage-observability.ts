// Lesson: failure-triage-observability — "Failure Triage & Open Telemetry".
// Deterministic scene builder (§4.3): pure function of stepIndex.

import { cell, edge, node, patchMany, scene, callout, tok } from '../../scenes/common';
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

function inc(state?: NodeState, sublabel?: string): SceneNode {
  return node('inc', 'message', 'Incident', 24, 150, 170, 90, {
    sublabel: sublabel ?? 'quality dropped',
    state,
  });
}

function tr(state?: NodeState, sublabel?: string): SceneNode {
  return node('tr', 'router', 'Trace Collector', 250, 40, 210, 70, {
    sublabel: sublabel ?? 'one trace id / request',
    state,
  });
}

function spans(cells: SceneCell[], sublabel: string, state?: NodeState): SceneNode {
  return node('spans', 'chunk', 'Span Set', 250, 150, 210, 190, { sublabel, state, cells });
}

function grade(state?: NodeState, sublabel?: string, cells?: SceneCell[]): SceneNode {
  return node('grade', 'judge', 'Grade Judge', 520, 40, 200, 70, {
    sublabel: sublabel ?? 'good / flagged',
    state,
    cells,
  });
}

function store(state?: NodeState, sublabel?: string, cells?: SceneCell[]): SceneNode {
  return node('store', 'cache', 'Span Store', 520, 150, 200, 90, {
    sublabel: sublabel ?? 'retention policy',
    state,
    cells,
  });
}

function dash(cells: SceneCell[], sublabel: string, state?: NodeState): SceneNode {
  return node('dash', 'checkpoint', 'Layer Dashboards', 770, 40, 170, 190, { sublabel, state, cells });
}

function rerank(state?: NodeState, sublabel?: string): SceneNode {
  return node('rerank', 'retriever', 'Reranker', 520, 270, 200, 70, {
    sublabel: sublabel ?? 'cutoff 0.25',
    state,
  });
}

function toolrt(state?: NodeState, sublabel?: string): SceneNode {
  return node('toolrt', 'tool', 'Tool Runtime', 770, 270, 170, 70, {
    sublabel: sublabel ?? '3 tools',
    state,
  });
}

// ---------- cell rows ----------

const STAGE_KEYS = ['router', 'retrieval', 'prompt', 'model', 'tools', 'gate'] as const;
const DASH_KEYS = ['retr-miss', 'schema', 'ground-p10', 'cost/resolved'] as const;

function spanCells(vals: readonly string[], states?: readonly (NodeState | undefined)[]): SceneCell[] {
  return STAGE_KEYS.map((key, i) => cell(key, vals[i], states?.[i]));
}

function dashCells(vals: readonly string[], states?: readonly (NodeState | undefined)[]): SceneCell[] {
  return DASH_KEYS.map((key, i) => cell(key, vals[i], states?.[i]));
}

// ---------- edges ----------

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-inc-tr', 'inc', 'tr', 'prompt-flow', { label: 'request' }),
    edge('e-tr-spans', 'tr', 'spans', 'checkpoint', { label: 'span / stage' }),
    edge('e-spans-grade', 'spans', 'grade', 'prompt-flow', { label: 'grade' }),
    edge('e-grade-store', 'grade', 'store', 'checkpoint', { label: 'retain' }),
    edge('e-store-dash', 'store', 'dash', 'fallback', { label: 'aggregate' }),
    edge('e-spans-rerank', 'spans', 'rerank', 'retrieval', { label: 'rerank call' }),
    edge('e-spans-tools', 'spans', 'toolrt', 'tool-call', { label: 'tool spans' }),
    edge('e-dash-tr', 'dash', 'tr', 'fallback', { label: 'bisect' }),
  ];
}

// ---------- per-step scenes ----------

function s1(): SceneSpec {
  const nodes = [
    inc('active', '"answers got worse" · 4 days'),
    tr('idle', 'no trace id'),
    spans(
      spanCells(['no span', 'no span', 'no span', 'answer text only', 'no span', 'no span']),
      'final answer only',
      'idle',
    ),
    grade('idle', 'not wired'),
    store('dead', 'answers only · 0 spans'),
    dash(dashCells(['model acc 88%', 'n/a', 'n/a', 'n/a']), 'one chart · end-to-end', 'idle'),
    rerank('idle', 'cutoff 0.25'),
    toolrt('idle', '3 tools'),
  ];
  const edges = patchMany(baseEdges(), { 'e-inc-tr': { state: 'active' } });
  return scene(
    nodes,
    edges,
    [tok('t-report', 'report', 215, 186, 'query', 'moving')],
    callout(
      40,
      356,
      '"Quality dropped." Product says the model changed. Prompt says the template broke.\nRetrieval says the index drifted. Each is armed with one anecdote and a screenshot.\nThere is no shared timeline, because only final answers were ever logged.',
      'warn',
    ),
  );
}

function s2(): SceneSpec {
  const nodes = [
    inc('idle', 'day 4 · 2 escalated tickets'),
    tr('dead', 'answer-only logs'),
    spans(
      spanCells(
        ['—', '—', '—', 'answer text', 'retry ×3 invisible', 'grade unknown'],
        ['dead', 'dead', 'dead', 'idle', 'dead', 'dead'],
      ),
      'stages collapsed into one blob',
      'dead',
    ),
    grade('dead', 'no inputs to grade'),
    store('dead', 'nothing to replay'),
    dash(dashCells(['model acc 88%', 'n/a', 'n/a', 'n/a'], ['idle', 'dead', 'dead', 'dead']), 'can not slice', 'idle'),
    rerank('idle', 'cutoff 0.25'),
    toolrt('conflict', 'timeout? unverifiable'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-spans-grade': { state: 'conflict' },
    'e-spans-tools': { state: 'conflict' },
    'e-grade-store': { state: 'dashed' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-retry', 'retry ×3', 640, 300, 'tool-req', 'blocked')],
    callout(
      40,
      356,
      'The retry loop, the tool timeout, the retrieval miss: none of them exist in the record.\nA blank span set means every hypothesis costs an engineer-day to disprove,\nand the postmortem ends with "model behavior changed" — an unfalsifiable verb.',
      'error',
    ),
  );
}

function s3(): SceneSpec {
  const nodes = [
    inc('idle', 'same request, instrumented'),
    tr('active', 'trace#8f2c · 6 spans'),
    spans(
      spanCells(
        ['12 ms', '184 ms', '9 ms', '742 ms', '2,100 ms', '31 ms'],
        ['active', 'active', 'active', 'active', 'active', 'active'],
      ),
      'parent + one child per stage',
      'active',
    ),
    grade('active', 'grade every answer'),
    store('active', 'write path open'),
    dash(dashCells(['—', '—', '—', '—']), 'needs volume', 'idle'),
    rerank('idle', 'cutoff 0.25'),
    toolrt('idle', '3 tools'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-inc-tr': { state: 'active' },
    'e-tr-spans': { state: 'active' },
    'e-spans-grade': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-trace', 'trace#8f2c', 470, 96, 'write', 'moving')],
    callout(
      40,
      356,
      'One trace id per request, one span per stage: router, retrieval, prompt assembly,\nmodel, tools, gate. The router span holds the route decision, not a guess about it.\nStage timing is now a fact you can diff against yesterday instead of an argument.',
      'info',
    ),
  );
}

function s4(): SceneSpec {
  const nodes = [
    inc('idle', 'incident candidate'),
    tr('active', 'trace#8f2c · attrs on'),
    spans(
      spanCells(
        [
          'tier=fast · 0.81',
          'top-k 8 · score 0.62→0.21',
          'template v7 · 1.9k tok',
          'tier-b · cache 6,412 B',
          '3 calls · 1 timeout',
          'groundedness 0.44',
        ],
        ['active', 'conflict', 'hit', 'hit', 'conflict', 'conflict'],
      ),
      'attributes travel with spans',
      'active',
    ),
    grade('active', 'grounded 0.44 → flagged', [cell('schema', 'ok', 'hit'), cell('grounded', '0.44 < 0.85', 'conflict')]),
    store('active', 'flagged → keep 100%', [cell('queued', '118 traces', 'active')]),
    dash(dashCells(['6.1%', '2.3%', '0.61', '$0.021'], ['active', 'idle', 'active', 'idle']), 'per-layer series', 'active'),
    rerank('conflict', 'top score 0.21 vs cutoff'),
    toolrt('conflict', 'crm_lookup timeout 5 s'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-tr-spans': { state: 'active' },
    'e-spans-grade': { state: 'active' },
    'e-spans-rerank': { state: 'active' },
    'e-spans-tools': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-attr', 'span attrs', 470, 210, 'write', 'done')],
    callout(
      40,
      356,
      'Timing alone is not evidence: each span carries its own attributes — model id, cached\nbytes read, retriever scores against the cutoff, schema result, groundedness score.\nThe span that failed now says why, in units a specialist can read without the model.',
      'info',
    ),
  );
}

function s5(): SceneSpec {
  const nodes = [
    inc('idle', 'background traffic'),
    tr('active', '100% emitted · cheap'),
    spans(
      spanCells(
        ['emit', 'emit', 'emit', 'emit + 6.4k cached', 'emit', 'emit'],
        ['active', 'active', 'active', 'active', 'active', 'active'],
      ),
      'full set only for flagged',
      'active',
    ),
    grade('active', '1% good · 100% flagged', [cell('grade', 'good', 'idle'), cell('sample', 'keep 1 of 100', 'hit')]),
    store(
      'hit',
      '9.1 TB → 2.1 TB / week',
      [cell('good', 'sample 1%', 'hit'), cell('flagged', 'keep 100%', 'locked'), cell('ttl', '30 d hot · 180 d cold', 'idle')],
    ),
    dash(dashCells(['6.0%', '2.2%', '0.63', '$0.020'], ['active', 'active', 'active', 'active']), 'aggregates intact', 'active'),
    rerank('idle', 'cutoff 0.25'),
    toolrt('idle', 'nominal'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-spans-grade': { state: 'active' },
    'e-grade-store': { state: 'active' },
    'e-store-dash': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-sample', '1% sample', 660, 122, 'write', 'moving')],
    callout(
      40,
      356,
      'Keeping every full span set is unaffordable, so retention follows the grade: sample 1% of\ngood traces, keep 100% of flagged ones. Traced tokens fall 118k → 27k per 1k requests\n(−91k) and export cost drops $0.31 per 1k requests — the detail survives where it is needed.',
      'warn',
    ),
  );
}

function s6(): SceneSpec {
  const nodes = [
    inc('idle', 'weekly review'),
    tr('idle', 'trace ids queryable'),
    spans(
      spanCells(['router', 'retrieval', 'prompt', 'model', 'tools', 'gate'], ['idle', 'spill', 'idle', 'hit', 'idle', 'active']),
      'sliced by failing layer',
      'active',
    ),
    grade('active', '1,204 graded'),
    store('hit', '7 days retained', [cell('good', 'sampled', 'hit'), cell('flagged', 'all', 'locked'), cell('ttl', '30 d hot', 'idle')]),
    dash(
      dashCells(
        ['retrieval-miss 6.1%', 'schema-invalid 2.3%', 'grounded p10 0.61', 'cost/resolved $0.021'],
        ['spill', 'active', 'active', 'active'],
      ),
      '4 layer charts',
      'active',
    ),
    rerank('idle', 'cutoff 0.25'),
    toolrt('idle', 'nominal'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-store-dash': { state: 'active' },
    'e-dash-tr': { state: 'dashed' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-slice', 'slice', 890, 130, 'read', 'done')],
    callout(
      40,
      356,
      'Dashboards are cut by failure layer, not by model: retrieval-miss rate, schema-invalid rate,\ngroundedness p10, cost per resolved task. Each line has its own baseline and its own alarm.\nThe end-to-end accuracy number that started the argument is no longer the unit of triage.',
      'ok',
    ),
  );
}

function s7(): SceneSpec {
  const nodes = [
    inc('idle', '345 flagged traces'),
    tr('idle', 'attributed'),
    spans(
      spanCells(
        ['6 traces', '118 traces red', '9 traces', '41 traces', '93 traces', '78 traces'],
        ['idle', 'conflict', 'idle', 'hit', 'conflict', 'active'],
      ),
      'first red span wins',
      'active',
    ),
    grade('active', '345 / 1,204 flagged'),
    store('hit', '345 full sets kept', [cell('good', '12 kept', 'hit'), cell('flagged', '345 kept', 'locked'), cell('ttl', '30 d hot', 'idle')]),
    dash(
      dashCells(
        ['61% config / retrieval', '27% tools', '12% model', 'p95 742 ms · flat'],
        ['mutated', 'active', 'hit', 'hit'],
      ),
      'attribution by red span',
      'active',
    ),
    rerank('idle', 'cutoff 0.25'),
    toolrt('idle', 'nominal'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-store-dash': { state: 'active' },
    'e-dash-tr': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-share', '12% model', 890, 240, 'read', 'done')],
    callout(
      40,
      356,
      'Attributing 345 flagged traces to their first red span: 61% config or retrieval, 27% tools,\n12% model. Model tier, temperature, and prompts were byte-identical all month.\nThe suspect tier is almost always the last place the evidence points.',
      'ok',
    ),
  );
}

function s8(): SceneSpec {
  const nodes = [
    inc('active', 'regression · 14:20'),
    tr('active', 'replayable traces'),
    spans(
      spanCells(
        ['12 ms ok', 'top 0.21 < cut 0.42', 'v7 unchanged', 'p95 742 ms flat', 'nominal', 'grounded 0.44'],
        ['hit', 'conflict', 'idle', 'hit', 'idle', 'conflict'],
      ),
      'retrieval span is red',
      'conflict',
    ),
    grade('active', 'flagged ×118'),
    store('hit', '118 kept · replayed', [cell('good', '1 sampled', 'hit'), cell('flagged', '118 kept', 'locked'), cell('ttl', '30 d hot', 'idle')]),
    dash(
      dashCells(
        ['miss 6.1% → 31.0%', 'schema 2.4%', 'p10 0.61 → 0.44', 'cost $0.038'],
        ['spill', 'idle', 'conflict', 'conflict'],
      ),
      'cliff 14:05 · deploy 14:02',
      'conflict',
    ),
    rerank('conflict', 'cutoff 0.25 → 0.42'),
    toolrt('idle', 'nominal'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-inc-tr': { state: 'active' },
    'e-tr-spans': { state: 'active' },
    'e-spans-rerank': { state: 'conflict' },
    'e-store-dash': { state: 'active' },
    'e-dash-tr': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-cliff', 'miss ↑', 890, 130, 'flush', 'blocked')],
    callout(
      40,
      356,
      'The retrieval-miss chart cliffs at 14:05; one config deploy at 14:02 raised the rerank cutoff\n0.25 → 0.42, so 31% of queries drop their best passage. Prompt v7 and the model are untouched.\nTime-to-diagnosis 49 min → 7 min: −2,520,000 ms of triage latency, no model rollback attempted.',
      'error',
    ),
  );
}

function s9(): SceneSpec {
  const nodes = [
    inc('active', 'latency alert · p99'),
    tr('active', 'trace#b41e'),
    spans(
      spanCells(
        ['12 ms ok', '184 ms ok', '9 ms ok', 'p95 742 ms flat', '5.0 s timeout ×3 + 2 retries', '31 ms ok'],
        ['hit', 'hit', 'hit', 'hit', 'conflict', 'hit'],
      ),
      'tools span is red',
      'conflict',
    ),
    grade('idle', 'quality fine'),
    store('hit', '14 slow traces kept', [cell('good', 'sampled', 'hit'), cell('flagged', '14 kept', 'locked'), cell('ttl', '30 d hot', 'idle')]),
    dash(
      dashCells(['miss 5.8%', 'schema 2.1%', 'p10 0.61 ok', 'cost/resolved +$0.03'], ['idle', 'idle', 'hit', 'conflict']),
      'p99 6.8 s · p50 1.2 s',
      'conflict',
    ),
    rerank('idle', 'cutoff 0.25'),
    toolrt('conflict', 'crm_lookup p99 5.0 s'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-inc-tr': { state: 'active' },
    'e-tr-spans': { state: 'active' },
    'e-spans-tools': { state: 'conflict' },
    'e-store-dash': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-timeout', 'timeout', 830, 250, 'tool-req', 'blocked')],
    callout(
      40,
      356,
      'Second incident: end-to-end p99 is +2,100 ms and the model span says p95 742 ms — flat, zero\ndelta against baseline. The red span is tools: crm_lookup timing out at 5.0 s, retried twice.\nThe fix is a client timeout and a circuit breaker, neither of them in the prompt.',
      'warn',
    ),
  );
}

function s10(): SceneSpec {
  const nodes = [
    inc('idle', 'next incident'),
    tr('active', 'trace id → replay'),
    spans(
      spanCells(
        ['Q3: model?', 'Q2: red span', 'Q2: red span', 'Q3: model?', 'Q3: tool?', 'Q1: grade'],
        ['idle', 'locked', 'locked', 'idle', 'locked', 'locked'],
      ),
      'ladder asks in order',
      'locked',
    ),
    grade('active', 'grade drives replay'),
    store('hit', 'replay hook wired', [cell('good', 'sampled', 'hit'), cell('flagged', 'kept', 'locked'), cell('ttl', '30 d hot', 'idle')]),
    dash(
      dashCells(
        ['Q1 config diff in window?', 'Q2 which span is red?', 'Q3 model or awaited tool?', 'answer in 3 spans'],
        ['locked', 'locked', 'locked', 'hit'],
      ),
      'triage ladder',
      'locked',
    ),
    rerank('idle', 'cutoff 0.25'),
    toolrt('idle', 'nominal'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-store-dash': { state: 'active' },
    'e-dash-tr': { state: 'active' },
    'e-spans-grade': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-ladder', '3 spans', 890, 130, 'read', 'moving')],
    callout(
      40,
      356,
      'The ladder, in order: (1) did config, the index, or the tool registry change in this deploy\nwindow? (2) which span is red against its OWN baseline? (3) is that span the model, or a tool\nthe model was waiting on? Model-tier changes are an answer, never the first hypothesis.',
      'info',
    ),
  );
}

function s11(): SceneSpec {
  const nodes = [
    inc('idle', 'postmortem closed'),
    tr('active', 'traces are the repro'),
    spans(
      spanCells(['312 cases', '312 cases', '312 cases', '312 cases', '312 cases', '312 cases'], ['hit', 'hit', 'hit', 'hit', 'hit', 'hit']),
      'golden set per stage',
      'hit',
    ),
    grade('hit', 'flagged → golden case', [cell('golden', '312 cases', 'hit'), cell('new', '+4 per postmortem', 'active')]),
    store('hit', 'replays wired into CI', [cell('good', 'sampled', 'hit'), cell('flagged', 'kept', 'locked'), cell('ttl', '30 d hot', 'idle')]),
    dash(
      dashCells(['miss 5.9%', 'schema 2.0%', 'p10 0.66', 'cost/resolved $0.019'], ['hit', 'hit', 'hit', 'hit']),
      'alarms wired to layers',
      'hit',
    ),
    rerank('locked', 'cutoff change → alert'),
    toolrt('locked', 'timeout budget enforced'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-tr-spans': { state: 'active' },
    'e-spans-grade': { state: 'active' },
    'e-grade-store': { state: 'active' },
    'e-store-dash': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-golden', 'case +4', 640, 116, 'write', 'moving')],
    callout(
      40,
      356,
      'Every postmortem auto-expands the golden set: the flagged traces become replayable cases (here\n+4, 312 total) and the chart that caught the incident becomes an alarm. Observability pays twice:\nthe diagnosis today, and the regression that can not silently ship again tomorrow.',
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
    id: 'fto-01',
    beat: 'problem',
    label: 'Quality drops, three factions',
    description:
      'Answers degrade over four days. Product blames the model, prompt engineering blames the template, retrieval blames the index — and nobody can point at a timestamp, because only final answers were logged.',
    codeRef: { snippetId: 'fto-ladder', highlightLines: [1, 4] },
    metrics: { tokensIn: 900, toolCalls: 1, estCostUsd: 0.004, latencyMs: 1200 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Hosted APIs hand back usage, stop reason, and model id per call, but no stage-level spans — the trace has to be assembled around the call by your own code.',
        sourceId: 'anthropic-context-engineering',
      },
    ],
  },
  {
    id: 'fto-02',
    beat: 'problem',
    label: 'Retries and tools are invisible',
    description:
      'The retry loop, the tool timeout, and the retrieval miss leave no trace. Each hypothesis costs an engineer-day to disprove, and the postmortem lands on "model behavior changed".',
    codeRef: { snippetId: 'fto-span-export', highlightLines: [1, 4, 8] },
    metrics: { toolCalls: 3, retries: 3, latencyMs: 2100, estCostUsd: 0.006 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Without durable execution, three retries collapse into one opaque call; Temporal already records each attempt, timeout, and backoff as history events.',
        sourceId: 'temporal-activities',
      },
    ],
  },
  {
    id: 'fto-03',
    beat: 'technique',
    label: 'One trace, one span per stage',
    description:
      'Emit one trace per request with a child span per stage: router, retrieval, prompt assembly, model, tools, gate. Stage timing becomes a diffable fact instead of an argument.',
    codeRef: { snippetId: 'fto-spans-yaml', highlightLines: [1, 2, 3, 4, 5, 6, 7, 8] },
    metrics: { toolCalls: 6, latencyMs: 14, estCostUsd: 0.0002 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Graph runtimes checkpoint each node boundary in thread state, so node boundaries are the natural span boundaries — with inputs and outputs already recorded.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'fto-04',
    beat: 'technique',
    label: 'Put attributes on the spans',
    description:
      'Timing alone is not evidence: each span carries model id, cached bytes read, retriever scores against the cutoff, schema result, and groundedness, so a red span explains itself.',
    codeRef: { snippetId: 'fto-span-export', highlightLines: [6, 7, 8, 9] },
    metrics: { toolCalls: 4, tokensIn: 180, estCostUsd: 0.0001, latencyMs: 6 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'MCP tool results and errors return as structured tool_result blocks; recording them per span turns "the tool timed out" into an attribute instead of a guess.',
        sourceId: 'mcp-tools',
      },
    ],
  },
  {
    id: 'fto-05',
    beat: 'technique',
    label: 'Keep the full set only when flagged',
    description:
      'Retention follows the grade: sample 1% of good traces, keep 100% of flagged ones. Traced tokens drop 118k → 27k per 1k requests (−91k) and export cost drops $0.31 per 1k requests.',
    codeRef: { snippetId: 'fto-spans-yaml', highlightLines: [14, 15, 16, 17] },
    metrics: { tokensIn: -91000, estCostUsd: -0.31, cacheHits: 1 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Self-hosted serving exposes queue time, prefill, and decode separately; exporting those as span attributes splits "the model is slow" into queueing versus generation.',
        sourceId: 'vllm-mp',
      },
    ],
  },
  {
    id: 'fto-06',
    beat: 'insight',
    label: 'Dashboards cut by failure layer',
    description:
      'Four charts replace the one accuracy number: retrieval-miss rate 6.1%, schema-invalid rate 2.3%, groundedness p10 0.61, cost per resolved task $0.021 — each with its own baseline and alarm.',
    codeRef: { snippetId: 'fto-spans-yaml', highlightLines: [18, 19, 20, 21, 22, 23, 24] },
    metrics: { toolCalls: 4, cacheHits: 2 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'HELM scores the same scenarios across many separate metrics rather than one aggregate — the same slice-by-failure-mode discipline, applied offline to hosted or self-hosted models.',
        sourceId: 'helm',
      },
    ],
  },
  {
    id: 'fto-07',
    beat: 'insight',
    label: 'The model is rarely the culprit',
    description:
      'Attributing 345 flagged traces to their first red span: 61% config or retrieval, 27% tools, 12% model. Model tier, temperature, and prompt bytes were unchanged, and model p95 sat flat.',
    codeRef: { snippetId: 'fto-ladder', highlightLines: [3, 6] },
    metrics: { toolCalls: 12, latencyMs: 0 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Structured-program serving (SGLang) reports per-stage cost of a program, which is what clears the model: a flat generation curve against a moving end-to-end one.',
        sourceId: 'sglang',
      },
    ],
  },
  {
    id: 'fto-08',
    beat: 'case',
    label: 'Bisect a "quality regression"',
    description:
      'The retrieval-miss chart cliffs at 14:05 and a 14:02 config deploy raised the rerank cutoff 0.25 → 0.42; prompt v7 was byte-identical and model p95 flat. Time-to-diagnosis falls 49 min → 7 min, a triage-latency delta of −2,520,000 ms.',
    codeRef: { snippetId: 'fto-ladder', highlightLines: [4, 5, 6, 7] },
    metrics: { toolCalls: 2, retries: 0, latencyMs: -2520000 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'A hosted-model pipeline can bisect purely in config because the trace stores model id and template version per request — no redeploy needed to prove the model did not change.',
        sourceId: 'lmeval-harness',
      },
    ],
  },
  {
    id: 'fto-09',
    beat: 'case',
    label: 'Latency spike, one tool timeout',
    description:
      'End-to-end p99 rises 2,100 ms while the model span reports p95 742 ms with zero delta from baseline. The red span is tools: crm_lookup timing out at 5.0 s and retried twice.',
    codeRef: { snippetId: 'fto-ladder', highlightLines: [8, 9] },
    metrics: { toolCalls: 3, retries: 2, latencyMs: 2100, estCostUsd: 0.012 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Activity-level timeouts, retry limits, and heartbeats put the ceiling in the workflow definition, so the span shows "5.0 s + 2 retries" instead of a mystery 12 s.',
        sourceId: 'temporal-activities',
      },
    ],
  },
  {
    id: 'fto-10',
    beat: 'recap',
    label: 'The three-question ladder',
    description:
      'Triage order, always: did config, index, or the tool registry change in this deploy window; which span is red against its own baseline; is that span the model or a tool it awaited?',
    codeRef: { snippetId: 'fto-ladder', highlightLines: [1, 2, 3] },
    metrics: { toolCalls: 3 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Question one is testable offline: harness runs over fixed checkpoints catch config and index regressions before traffic does, whether the model is hosted or self-hosted.',
        sourceId: 'lmeval-harness',
      },
    ],
  },
  {
    id: 'fto-11',
    beat: 'recap',
    label: 'Postmortems feed the golden set',
    description:
      'Every closed incident converts its flagged traces into replayable golden cases (+4 here, 312 total) and turns the chart that caught it into an alarm, so the failure cannot ship silently again.',
    codeRef: { snippetId: 'fto-ladder', highlightLines: [10] },
    metrics: { toolCalls: 4, cacheHits: 1 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Golden cases replay against checkpointed thread state, so the exact recorded inputs re-enter the same graph node that failed, not a re-simulated approximation.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
];

// ---------- snippets ----------

const snippets: Lesson['snippets'] = {
  'fto-spans-yaml': {
    lang: 'yaml',
    title: 'Trace, span, and retention policy',
    code: `trace:
  span_per_stage:
    - router
    - retrieval
    - prompt_assembly
    - model
    - tools
    - gate
  span_attributes:
    - model_id
    - cache_hit_bytes
    - retriever_scores
    - groundedness
retention:
  sample_good: 0.01
  keep_flagged: 1.0
  hot_days: 30
dashboards:
  group_by: failing_layer
  alerts:
    - retrieval_miss_rate
    - schema_invalid_rate
    - groundedness_p10
    - cost_per_resolved_task`,
  },
  'fto-span-export': {
    lang: 'json',
    title: 'Exported span set (flagged trace)',
    code: `{
  "trace_id": "8f2c1a9d",
  "request": "where is my order",
  "grade": "flagged",
  "spans": [
    {"name": "retrieval", "ms": 184, "top_score": 0.21, "cutoff": 0.42, "miss": true},
    {"name": "model", "ms": 742, "p95_ms": 742, "cache_hit_bytes": 6412, "model_id": "tier-b"},
    {"name": "tools", "ms": 2100, "calls": 3, "timeouts": 1, "tool": "crm_lookup"},
    {"name": "gate", "ms": 31, "groundedness": 0.44, "schema_invalid": false}
  ],
  "retained": true,
  "retention_reason": "flagged -> keep 100%"
}`,
  },
  'fto-ladder': {
    lang: 'text',
    title: 'Triage ladder + two bisect logs',
    code: `LADDER 1: did config / index / tool registry change in this deploy window?
LADDER 2: which span is red against ITS OWN baseline, not the model's?
LADDER 3: is the red span the model, or a tool the model was waiting on?
:: incident inc#221 → 118 flagged traces, all kept + replayable
:: bisect: retrieval_miss 6.1% → 31.0% at 14:05; deploy 14:02 set rerank cutoff 0.25 → 0.42
:: prompt v7 byte-identical · model tier-b p95 742 ms flat → model not implicated
:: rollback cutoff → miss 5.9% · p10 0.66 · diagnosed in 7 min (was 49 min)
:: incident inc#240 → p99 6.8 s (+2,100 ms) while model p95 stayed 742 ms
:: span "tools" red: crm_lookup timeout 5.0 s ×3 calls + 2 retries → client timeout added
:: postmortem rule: every closed incident adds golden cases + one layer alarm`,
  },
};

// ---------- lesson export ----------

export const lesson: Lesson = {
  id: 'failure-triage-observability',
  title: 'Failure Triage & Open Telemetry',
  minutes: 11,
  difficulty: 'intermediate',
  blurb: 'Spans, quality signals, and bisecting the failure stage.',
  prereqs: ['eval-regression-gate'],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [
    source('langgraph-memory'),
    source('temporal-activities'),
    source('mcp-tools'),
    source('helm'),
    source('lmeval-harness'),
    source('vllm-mp'),
    source('sglang'),
    source('anthropic-context-engineering'),
  ],
  checkpointQuestion: {
    prompt:
      'Answer quality drops and end-to-end accuracy falls 6 points. What is the first triage move with stage-level spans in place?',
    options: [
      'Swap to the larger model tier and watch whether accuracy recovers',
      'Rewrite the system prompt, since prompt changes are cheapest to ship',
      'Find the first red span against its own per-stage baseline — usually config, retrieval, or a tool, not the model',
      'Re-run the full eval suite on every model tier before touching anything',
    ],
    correctIndex: 2,
    explanation:
      'Spans attribute the failure before anyone edits anything: retrieval-miss rate, schema-invalid rate, groundedness p10, and tool timeouts each have their own baseline. In the observed 345 flagged traces, 61% were config/retrieval and 27% tools, versus 12% model.',
  },
};
