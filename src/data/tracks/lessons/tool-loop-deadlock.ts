// Exemplar lesson: tool-loop-deadlock — "Tool Loop Deadlocks & Circuit Breakers".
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

// ---------- node factories ----------

function agent(state?: NodeState): SceneNode {
  return node('agent', 'router', 'Agent Loop', 40, 180, 170, 72, { sublabel: 'plan · act · observe', state });
}

function schema(state?: NodeState): SceneNode {
  return node('schema', 'tool', 'Schema Guard', 280, 80, 190, 64, { sublabel: 'validate client-side', state });
}

function payments(state?: NodeState): SceneNode {
  return node('payments', 'tool', 'Payments API', 530, 80, 190, 64, { sublabel: 'flaky upstream', state });
}

function ledger(state?: NodeState): SceneNode {
  return node('ledger', 'cache', 'Idempotency Ledger', 530, 190, 190, 64, { sublabel: 'keys → receipts', state });
}

function breaker(sublabel = 'closed', state?: NodeState): SceneNode {
  return node('breaker', 'checkpoint', 'Circuit Breaker', 280, 280, 190, 64, { sublabel, state });
}

function fallback(state?: NodeState): SceneNode {
  return node('fallback', 'tool', 'Human Queue', 530, 320, 190, 64, { sublabel: 'trace attached', state });
}

// ---------- edges ----------

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-agent-schema', 'agent', 'schema', 'tool-call', { label: 'args' }),
    edge('e-schema-pay', 'schema', 'payments', 'tool-call', { label: 'exec' }),
    edge('e-pay-ledger', 'payments', 'ledger', 'tool-call', { label: 'idem key' }),
    edge('e-schema-break', 'schema', 'breaker', 'checkpoint', { label: 'failures' }),
    edge('e-break-fallback', 'breaker', 'fallback', 'fallback', { label: 'escalate' }),
  ];
}

// ---------- per-step scenes ----------

function s1(): SceneSpec {
  return scene(
    [agent('active'), schema('conflict'), payments('conflict'), ledger('idle'), breaker(), fallback()],
    patchMany(baseEdges(), { 'e-agent-schema': { state: 'active' }, 'e-schema-pay': { state: 'conflict' } }),
    [tok('t-req1', 'req #1', 240, 110, 'tool-req', 'blocked')],
    callout(
      40,
      356,
      'The refund call 500s.\nThe agent resends the identical payload — same failure, new bill.',
      'warn',
    ),
  );
}

function s2(): SceneSpec {
  return scene(
    [agent('conflict'), schema('conflict'), payments('conflict'), ledger('idle'), breaker(), fallback()],
    patch(baseEdges(), 'e-schema-pay', { state: 'conflict' }),
    [tok('t-storm', 'req ×6 / 10s', 240, 110, 'tool-req', 'blocked')],
    callout(
      40,
      356,
      'Six calls in ten seconds against a hard-down API.\nThe loop has no stop condition.',
      'error',
    ),
  );
}

function s3(): SceneSpec {
  return scene(
    [agent('active'), schema('active'), payments('idle'), ledger('idle'), breaker(), fallback()],
    patch(baseEdges(), 'e-agent-schema', { state: 'active' }),
    [tok('t-bad', '{bad args}', 240, 110, 'tool-req', 'blocked')],
    callout(
      40,
      356,
      'JSON-schema-validate arguments before any network call.\nMalformed calls die locally for free.',
      'info',
    ),
  );
}

function s4(): SceneSpec {
  return scene(
    [agent('idle'), schema('active'), payments('conflict'), ledger('idle'), breaker(), fallback()],
    patch(baseEdges(), 'e-schema-pay', { state: 'conflict', label: 'typed 4xx' }),
    [tok('t-err', 'retryable: false', 470, 110, 'flush', 'moving')],
    callout(
      40,
      356,
      'Typed errors carry {code, retryable, correlation_id}.\nNon-retryable stops the loop; retryable schedules backoff.',
      'info',
    ),
  );
}

function s5(): SceneSpec {
  return scene(
    [agent('active'), schema('active'), payments('active'), ledger('hit'), breaker(), fallback()],
    patchMany(baseEdges(), { 'e-schema-pay': { state: 'active' }, 'e-pay-ledger': { state: 'active' } }),
    [tok('t-idem', 'idem:A-2291', 470, 220, 'write', 'done')],
    callout(
      40,
      356,
      'Same logical write → same idempotency key.\nReplays collapse server-side; no double refunds.',
      'info',
    ),
  );
}

function s6(): SceneSpec {
  return scene(
    [agent('active'), schema('active'), payments('idle'), ledger(), breaker(), fallback()],
    patch(baseEdges(), 'e-schema-pay', { state: 'conflict', label: 'attempt 3 · 1.6s' }),
    [tok('t-backoff', 'deadline 8s', 400, 110, 'flush', 'waiting')],
    callout(
      40,
      356,
      'Exponential backoff with jitter, capped retries,\none deadline for the whole flow.',
      'ok',
    ),
  );
}

function s7(): SceneSpec {
  return scene(
    [agent('idle'), schema('active'), payments('dead'), ledger('idle'), breaker('OPEN · 3 fails', 'conflict'), fallback()],
    patchMany(baseEdges(), { 'e-schema-pay': { state: 'dashed' }, 'e-schema-break': { state: 'active' } }),
    [tok('t-open', 'OPEN', 350, 310, 'flush', 'blocked')],
    callout(
      40,
      356,
      'Three consecutive failures open the circuit.\nHalf-open lets one probe through before closing.',
      'ok',
    ),
  );
}

function s8(): SceneSpec {
  return scene(
    [agent('idle'), schema('active'), payments('hit'), ledger('hit'), breaker('OPEN · probe', 'conflict'), fallback()],
    patch(baseEdges(), 'e-pay-ledger', { state: 'active' }),
    [tok('t-replay', 'replay → receipt', 470, 220, 'write', 'done')],
    callout(
      40,
      356,
      'The charge succeeded but the response was lost.\nIdempotent replay returns the original receipt — no double charge.',
      'warn',
    ),
  );
}

function s9(): SceneSpec {
  return scene(
    [agent('idle'), schema('idle'), payments('dead'), ledger(), breaker('OPEN', 'conflict'), fallback('active')],
    patch(baseEdges(), 'e-break-fallback', { state: 'active' }),
    [tok('t-esc', 'escalate', 470, 350, 'flush', 'moving')],
    callout(
      40,
      356,
      'Frontier fallback also failed — circuit stays open.\nEscalate to the human queue with full trace context.',
      'error',
    ),
  );
}

function s10(): SceneSpec {
  return scene(
    [agent('active'), schema('hit'), payments('hit'), ledger('hit'), breaker('closed ✓', 'hit'), fallback()],
    patchMany(baseEdges(), { 'e-agent-schema': { state: 'active' }, 'e-schema-pay': { state: 'active' } }),
    [tok('t-ok', 'closed ✓', 350, 310, 'read', 'done')],
    callout(
      40,
      356,
      'Decision rule: validate first, type your errors, key your writes,\ncap retries with a deadline — let the breaker spend failures wisely.',
      'ok',
    ),
  );
}

function s11(): SceneSpec {
  return scene(
    [agent('active'), schema('hit'), payments('hit'), ledger('hit'), breaker('closed ✓', 'hit'), fallback()],
    patchMany(baseEdges(), { 'e-agent-schema': { state: 'active' }, 'e-schema-pay': { state: 'active' } }),
    [tok('t-ok', 'closed ✓', 350, 310, 'read', 'done')],
    callout(
      40,
      356,
      '□ Schema-validate before network\n□ Typed errors {code, retryable}\n□ Idempotency keys on every write\n□ Retries: backoff + cap + deadline\n□ Breaker: 3 fails → open → probe\n□ Escalation path with trace',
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
    id: 'tl-01',
    beat: 'problem',
    label: 'Same call, again',
    description:
      'The refund tool call 500s and the agent resends the identical payload. Same failure, new bill — nothing learned between attempts.',
    codeRef: { snippetId: 'trace-toolloop', highlightLines: [1, 2] },
    metrics: { toolCalls: 1, retries: 1, tokensIn: 300, estCostUsd: 0.004, latencyMs: 2200 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Provider tool-calling hands you the arguments for execution — the loop, retries, and failure policy are yours, not the provider\u2019s.',
        sourceId: 'anthropic-tool-use',
      },
    ],
  },
  {
    id: 'tl-02',
    beat: 'problem',
    label: 'Retry storm',
    description:
      'Six calls in ten seconds against a hard-down API. The loop has no stop condition, and the user is still waiting.',
    codeRef: { snippetId: 'trace-toolloop', highlightLines: [2, 3] },
    metrics: { toolCalls: 3, retries: 3, tokensIn: 900, estCostUsd: 0.012, latencyMs: 4800 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Temporal schedules activity retries with declared backoff policies and heartbeats — unbounded loops are a workflow bug, not an API fact.',
        sourceId: 'temporal-activities',
      },
      {
        runtime: 'hosted-api',
        summary:
          'OWASP flags unbounded consumption: a retry storm is a cost incident, so budget caps belong next to the loop.',
        sourceId: 'owasp-llm-top10',
      },
    ],
  },
  {
    id: 'tl-03',
    beat: 'technique',
    label: 'Validate at the door',
    description:
      'Validate tool arguments against a strict JSON schema before any network call. Malformed calls die locally, for free.',
    codeRef: { snippetId: 'tool-schema-json', highlightLines: [4, 5, 11, 12, 13] },
    metrics: { tokensIn: 150, latencyMs: 200 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Structured outputs constrain generation to the JSON schema, so malformed arguments die before execution.',
        sourceId: 'openai-structured-outputs',
      },
      {
        runtime: 'open-weights',
        summary:
          'Grammar-constrained decoding makes invalid JSON unrepresentable at the token level on your own serving stack.',
        sourceId: 'vllm-structured-outputs',
      },
    ],
  },
  {
    id: 'tl-04',
    beat: 'technique',
    label: 'Errors with types',
    description:
      'Errors carry {code, retryable, correlation_id}. The agent branches on the flag instead of string-matching prose.',
    codeRef: { snippetId: 'trace-toolloop', highlightLines: [5, 6] },
    metrics: { tokensIn: 120, latencyMs: 300 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'MCP tools declare typed results and error contracts; callers branch on code instead of parsing prose.',
        sourceId: 'mcp-tools',
      },
    ],
  },
  {
    id: 'tl-05',
    beat: 'technique',
    label: 'Idempotency keys',
    description:
      'Every write carries an idempotency key derived from the logical operation. Replays collapse server-side.',
    codeRef: { snippetId: 'retry-yaml', highlightLines: [12, 13, 14] },
    metrics: { toolCalls: 1, estCostUsd: 0.002, latencyMs: 400 },
  },
  {
    id: 'tl-06',
    beat: 'insight',
    label: 'Backoff with a deadline',
    description:
      'Exponential backoff with jitter, capped retries, and one deadline for the whole flow — not per attempt.',
    codeRef: { snippetId: 'retry-yaml', highlightLines: [1, 2, 3, 4, 5, 6, 7] },
    metrics: { retries: 1, latencyMs: 1600 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Retry policies, jitter, and deadlines are first-class workflow settings; the deadline is enforced by the runtime.',
        sourceId: 'temporal-activities',
      },
    ],
  },
  {
    id: 'tl-07',
    beat: 'insight',
    label: 'Circuit breaker',
    description:
      'Three consecutive failures open the circuit. Half-open lets one probe through before closing — failures stop compounding.',
    codeRef: { snippetId: 'retry-yaml', highlightLines: [8, 9, 10, 11] },
    metrics: { latencyMs: -800 },
  },
  {
    id: 'tl-08',
    beat: 'case',
    label: 'Partial failure, replayed',
    description:
      'The charge succeeded but the response was lost in transit. Idempotent replay returns the original receipt — no double charge.',
    codeRef: { snippetId: 'trace-toolloop', highlightLines: [7] },
    metrics: { toolCalls: 1, estCostUsd: 0.001, latencyMs: 250 },
  },
  {
    id: 'tl-09',
    beat: 'case',
    label: 'Breaker open → escalate',
    description:
      'Frontier fallback also failed and the circuit stays open. The flow escalates to the human queue with full trace context.',
    codeRef: { snippetId: 'trace-toolloop', highlightLines: [11] },
    metrics: { toolCalls: 1, estCostUsd: 0.002, latencyMs: 100 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Durable workflows park mid-flow and resume on external events — escalation to a human is a wait, not a crash.',
        sourceId: 'temporal-activities',
      },
      {
        runtime: 'hosted-api',
        summary:
          'OWASP excessive-agency guidance: cap what an agent may retry before handing control back to a human.',
        sourceId: 'owasp-llm-top10',
      },
    ],
  },
  {
    id: 'tl-10',
    beat: 'recap',
    label: 'Steady under failure',
    description:
      'Validated args, typed errors, keyed writes, capped retries, and a breaker that spends failures wisely. The loop stays steady under partial failure.',
    codeRef: { snippetId: 'retry-yaml', highlightLines: [9, 10, 11] },
    metrics: { toolCalls: 1, estCostUsd: 0.003, latencyMs: 900 },
  },
  {
    id: 'tl-11',
    beat: 'recap',
    label: 'Loop containment checklist',
    description:
      'The checklist: schema-validate before network, typed errors, idempotency keys on writes, backoff + cap + deadline, breaker thresholds, escalation with trace.',
    codeRef: { snippetId: 'tool-schema-json', highlightLines: [7, 8, 9] },
    metrics: {},
  },
];

// ---------- snippets ----------

const snippets: Lesson['snippets'] = {
  'tool-schema-json': {
    lang: 'json',
    title: 'Refund tool schema',
    code: `{
  "name": "issue_refund",
  "description": "Refund order A-#### per warranty policy.",
  "input_schema": {
    "type": "object",
    "properties": {
      "order_id": { "type": "string", "pattern": "^A-\\\\d{4}$" },
      "amount_cents": { "type": "integer", "minimum": 1 },
      "reason": { "enum": ["warranty", "goodwill"] }
    },
    "required": ["order_id", "amount_cents", "reason"],
    "additionalProperties": false
  }
}`,
  },
  'retry-yaml': {
    lang: 'yaml',
    title: 'Retry & breaker policy',
    code: `retry_policy:
  max_attempts: 3
  backoff: exponential
  base_delay_ms: 200
  jitter: full
  retryable_codes: [TIMEOUT, UNAVAILABLE]
deadline_ms: 8000
circuit_breaker:
  failures_to_open: 3
  open_state_ms: 30000
  half_open_probes: 1
idempotency:
  key: "refund:\${order_id}:\${request_id}"
  ttl_hours: 24`,
  },
  'trace-toolloop': {
    lang: 'text',
    title: 'Redacted trace: refund loop containment',
    code: `→ issue_refund({order_id:"A-2291", amount: 4999})   [bad key: amount]
← 500 UNAVAILABLE (attempt 1) → agent retries identical payload
← 500 UNAVAILABLE (attempt 2, identical)   [no stop condition]
:: schema guard: reject client-side — 0 network calls
← typed error {code: INSUFFICIENT_FUNDS, retryable: false}
:: loop halts: non-retryable → plan revision
:: idem key refund:A-2291:req-8812 → ledger HIT (same receipt)
:: breaker: 3 consecutive failures → OPEN (30s window)
:: half-open probe → 200 → CLOSED
✓ containment: 4 duplicate calls avoided
⚠ breaker OPEN + frontier fallback failed → human queue (trace attached)`,
  },
};

// ---------- lesson export ----------

export const lesson: Lesson = {
  id: 'tool-loop-deadlock',
  title: 'Tool Loop Deadlocks & Circuit Breakers',
  minutes: 15,
  difficulty: 'advanced',
  blurb:
    'Schema validation, typed errors, idempotency keys, bounded retries — and the breaker that stops retry storms.',
  prereqs: [],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [
    source('anthropic-tool-use'),
    source('openai-structured-outputs'),
    source('vllm-structured-outputs'),
    source('mcp-tools'),
    source('temporal-activities'),
    source('owasp-llm-top10'),
    source('react-2023'),
  ],
  checkpointQuestion: {
    prompt:
      'The payments tool returns {code: "INSUFFICIENT_FUNDS", retryable: false}. The agent has 3 retry attempts left. What should it do?',
    options: [
      'Retry immediately — the funds may appear',
      'Retry with exponential backoff until the deadline',
      'Stop retrying: revise the plan (notify the user, offer an alternative)',
      'Escalate straight to the human queue with the raw stack trace',
    ],
    correctIndex: 2,
    explanation:
      'Typed errors carry a retryable flag. Non-retryable codes must halt the retry loop — the correct action is plan revision, not more identical calls.',
  },
};
