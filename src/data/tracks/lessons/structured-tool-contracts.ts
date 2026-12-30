// Lesson: structured-tool-contracts — "Tool Schema Contracts & Structured Output".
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

function user(state?: NodeState, sublabel?: string): SceneNode {
  return node('user', 'message', 'Request', 24, 180, 160, 64, {
    sublabel: sublabel ?? 'refund a duplicate charge',
    state,
  });
}

function agent(cells: SceneCell[], sublabel: string, state?: NodeState): SceneNode {
  return node('agent', 'router', 'Agent Loop', 236, 130, 220, 150, { sublabel, state, cells });
}

function model(sublabel: string, state?: NodeState, cells?: SceneCell[]): SceneNode {
  return node('model', 'tool', 'Model API', 520, 24, 210, 60, { sublabel, state, cells });
}

function schema(sublabel: string, state?: NodeState, cells?: SceneCell[]): SceneNode {
  return node('schema', 'checkpoint', 'Schema Gate', 520, 124, 210, 64, { sublabel, state, cells });
}

function exec(sublabel: string, state?: NodeState): SceneNode {
  return node('exec', 'tool', 'refund_create', 520, 224, 210, 64, { sublabel, state });
}

function obs(sublabel: string, state?: NodeState, cells?: SceneCell[]): SceneNode {
  return node('obs', 'cache', 'Validator Log', 770, 110, 170, 80, { sublabel, state, cells });
}

// ---------- edges ----------

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-user-agent', 'user', 'agent', 'prompt-flow', { label: 'refund ask' }),
    edge('e-agent-model', 'agent', 'model', 'tool-call', { label: 'draft args' }),
    edge('e-model-agent', 'model', 'agent', 'prompt-flow', { label: 'tool_call json' }),
    edge('e-agent-schema', 'agent', 'schema', 'checkpoint', { label: 'validate' }),
    edge('e-schema-exec', 'schema', 'exec', 'tool-call', { label: 'invoke' }),
    edge('e-exec-agent', 'exec', 'agent', 'prompt-flow', { label: 'result' }),
    edge('e-schema-obs', 'schema', 'obs', 'fallback', { label: 'rejection' }),
  ];
}

// ---------- per-step scenes ----------

function s1(): SceneSpec {
  const nodes = [
    user('active'),
    agent([cell('plan', 'refund A-2291', 'active'), cell('args', 'amount: "$49.99"', 'conflict')], 'free-form json', 'active'),
    model('drafted args', 'active'),
    schema('no gate wired', 'idle'),
    exec('TypeError: expected integer cents', 'conflict'),
    obs('silent', 'idle'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-user-agent': { state: 'active' },
    'e-agent-model': { state: 'active' },
    'e-model-agent': { state: 'active' },
    'e-agent-schema': { state: 'dashed' },
    'e-schema-exec': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-call1', 'tool-req', 500, 205, 'tool-req', 'blocked')],
    callout(
      40,
      356,
      'The model emits amount: "$49.99" — a display string where\nthe contract wants integer cents. The executor receives it raw\nand crashes mid-call: the side effect was attempted, not blocked.',
      'error',
    ),
  );
}

function s2(): SceneSpec {
  const nodes = [
    user('idle'),
    agent([cell('plan', 'refund A-2291', 'active'), cell('args', 'action: "email_all_customers"', 'conflict')], 'enum not in vocabulary', 'active'),
    model('hallucinated tool shape', 'active'),
    schema('no gate wired', 'idle'),
    exec('unknown action → crash', 'dead'),
    obs('stack only', 'idle'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-agent-model': { state: 'active' },
    'e-model-agent': { state: 'active' },
    'e-schema-exec': { state: 'conflict' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-call2', 'tool-req', 500, 205, 'tool-req', 'blocked')],
    callout(
      40,
      356,
      'Worse: action: "email_all_customers" is an enum value that\ndoes not exist. A free string accepts the hallucination; the\nexecutor only discovers the truth on the way to doing it.',
      'error',
    ),
  );
}

function s3(): SceneSpec {
  const nodes = [
    user('idle'),
    agent([cell('attempt 1', '"$49.99"', 'conflict'), cell('attempt 2', 'byte-identical', 'conflict'), cell('attempt 3', 'byte-identical', 'conflict')], 'blind retry ×3', 'conflict'),
    model('regenerates same json', 'active'),
    schema('no gate wired', 'idle'),
    exec('crash ×3', 'dead'),
    obs('same trace ×3', 'spill'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-agent-model': { state: 'active' },
    'e-model-agent': { state: 'active' },
    'e-schema-exec': { state: 'conflict' },
    'e-exec-agent': { state: 'conflict' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-retry', 'retry (same args)', 465, 150, 'tool-req', 'moving')],
    callout(
      40,
      356,
      'The retry loop resends byte-identical malformed args and\ngets byte-identical crashes: 3 calls, $0.021, 4.2 s — pure\nidempotent waste, because nobody told the model what broke.',
      'warn',
    ),
  );
}

function s4(): SceneSpec {
  const nodes = [
    user('idle'),
    agent([cell('plan', 'refund A-2291', 'active'), cell('args', 'schema in prompt', 'idle')], 'contract-first loop', 'active'),
    model('sees strict schema', 'mutated', [cell('desc', 'amount_cents · enum actions', 'mutated')]),
    schema(
      'poka-yoke contract',
      'locked',
      [cell('amount_cents', 'integer ≥ 0', 'locked'), cell('action', 'enum ×3', 'locked')],
    ),
    exec('behind the wall now', 'idle'),
    obs('ready', 'idle'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-agent-schema': { state: 'active' },
    'e-schema-exec': { state: 'dashed' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-schema', 'load schema', 545, 205, 'write', 'done')],
    callout(
      40,
      356,
      'Fix 1 — poka-yoke schema: integer cents (not "$49.99"),\nclosed enums, required fields, additionalProperties: false.\nAmbiguous fee_note was renamed add_account_note after misuse.',
      'info',
    ),
  );
}

function s5(): SceneSpec {
  const nodes = [
    user('idle'),
    agent([cell('attempt', '"$49.99" again', 'conflict'), cell('queued', 'held at gate', 'idle')], 'validated before executed', 'active'),
    model('would draft same', 'idle'),
    schema(
      'REJECT · 2 field errors',
      'conflict',
      [cell('amount_cents', 'got string', 'conflict'), cell('action', 'not in enum', 'conflict')],
    ),
    exec('never called · 0 side effects', 'idle'),
    obs('log #7741 · structured error', 'hit'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-agent-schema': { state: 'active' },
    'e-schema-obs': { state: 'active' },
    'e-schema-exec': { state: 'dashed' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-rej', 'rejected', 500, 156, 'tool-req', 'blocked')],
    callout(
      40,
      356,
      'Fix 2 — pre-execution validation: the same bad call is\nrejected at the gate with a field-level error list. The wall\nsits BEFORE the side effect, so the blast radius is zero.',
      'info',
    ),
  );
}

function s6(): SceneSpec {
  const nodes = [
    user('idle'),
    agent([cell('plan', 'refund A-2291', 'active'), cell('args', 'valid by construction', 'hit')], 'decoding constrained', 'active'),
    model(
      'guided decode',
      'active',
      [cell('mode', 'structured outputs / grammar mask', 'hit')],
    ),
    schema('pass · 0 errors', 'hit'),
    exec('invoked with clean args', 'active'),
    obs('no entry needed', 'idle'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-agent-model': { state: 'active' },
    'e-model-agent': { state: 'active' },
    'e-agent-schema': { state: 'active' },
    'e-schema-exec': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-valid', 'tool-req ✓', 500, 200, 'tool-req', 'moving')],
    callout(
      40,
      356,
      'Fix 3 — constrained decoding: structured outputs / guided\ndecode mask the token stream so the emitted args parse and\nmatch the schema before any validator ever sees them.',
      'ok',
    ),
  );
}

function s7(): SceneSpec {
  const nodes = [
    user('idle'),
    agent(
      [cell('attempt 1/2', 'invalid → gate', 'conflict'), cell('repair', 'error echoed to model', 'active'), cell('cap', 'max 2 → escalate', 'locked')],
      'repair loop, capped',
      'active',
    ),
    model('repair pass sees validator error', 'active'),
    schema('reject → feedback', 'active'),
    exec('still idle', 'idle'),
    obs('#7741 → #7742 pass', 'mutated'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-agent-schema': { state: 'active' },
    'e-schema-obs': { state: 'active' },
    'e-schema-exec': { state: 'dashed' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-fix', 'error → repair', 640, 100, 'read', 'moving')],
    callout(
      40,
      356,
      'Fix 4 — repair loop WITH A CAP: feed the structured validation\nerror back once; max 2 attempts, then escalate to a human.\nUncapped repair is the retry storm from the deadlock lesson.',
      'info',
    ),
  );
}

function s8(): SceneSpec {
  const nodes = [
    user('idle'),
    agent([cell('wall-first', 'reject upstream', 'locked')], 'cost asymmetry', 'active'),
    model('cheap generation', 'idle'),
    schema('reject costs $0.006', 'hit'),
    exec('wrong execution ≈ $40k', 'locked'),
    obs('$0.006 vs $40,000', 'hit'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-schema-exec': { state: 'dashed' },
    'e-schema-obs': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-wall', 'stopped here', 500, 156, 'tool-req', 'blocked')],
    callout(
      40,
      356,
      'A rejected call costs cents (~$0.006). An executed wrong call\ncosts an incident (~$40,000 refund on the wrong order). Put the\nwall BEFORE the side effect — after it, you file tickets.',
      'ok',
    ),
  );
}

function s9(): SceneSpec {
  const nodes = [
    user('idle'),
    agent([cell('descriptions', 'rewritten + examples', 'mutated')], 'prompt surface', 'active'),
    model(
      'tool defs are input too',
      'mutated',
      [cell('add_account_note', 'was fee_note', 'mutated'), cell('examples', '2 per tool', 'mutated')],
    ),
    schema('unchanged rules', 'locked'),
    exec('call accuracy ↑', 'idle'),
    obs('14% fewer schema errors', 'hit'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-agent-model': { state: 'active' },
    'e-model-agent': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-desc', 'desc v2', 465, 90, 'write', 'moving')],
    callout(
      40,
      356,
      'Tool descriptions are prompt surface: names, docs, and examples\nland in the context and move call accuracy. Renaming fee_note →\nadd_account_note + worked examples cut schema errors 14%.',
      'info',
    ),
  );
}

function s10(): SceneSpec {
  const nodes = [
    user('idle', 'refund duplicated A-2291'),
    agent([cell('args', 'one-shot valid', 'hit')], 'first try', 'active'),
    model('guided decode on', 'active'),
    schema(
      'pass · 4999 cents · refund_order',
      'hit',
      [cell('amount_cents', '4999', 'hit'), cell('action', 'refund_order', 'hit')],
    ),
    exec('200 · receipt filed', 'hit'),
    obs('pass · no repair', 'hit'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-user-agent': { state: 'active' },
    'e-agent-model': { state: 'active' },
    'e-model-agent': { state: 'active' },
    'e-agent-schema': { state: 'active' },
    'e-schema-exec': { state: 'active' },
    'e-exec-agent': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-done', 'done', 500, 210, 'tool-req', 'done')],
    callout(
      40,
      356,
      'Case, after the refactor: {"order_id":"A-2291","amount_cents":4999,\n"action":"refund_order"} passes the gate first try, executes, files\na receipt. One tool call, zero repairs, zero retries.',
      'ok',
    ),
  );
}

function s11(): SceneSpec {
  const nodes = [
    user('idle', 'injected side task'),
    agent([cell('tried', 'export_all_pii', 'conflict')], 'hallucinated name', 'conflict'),
    model('name not in defs', 'conflict'),
    schema(
      'unknown tool → reject',
      'conflict',
      [cell('enum', 'no export_*', 'locked'), cell('allowlist', '3 tools only', 'locked')],
    ),
    exec('not on allowlist · locked', 'locked'),
    obs('#7750 flagged', 'mutated'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-agent-schema': { state: 'conflict' },
    'e-schema-obs': { state: 'active' },
    'e-schema-exec': { state: 'conflict' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-pii', 'export_all_pii', 500, 156, 'flush', 'blocked')],
    callout(
      40,
      356,
      'Case — injection-flavored: an embedded instruction steers the\nagent toward a tool named export_all_pii. It is not in the enum\nor the executor allowlist: rejected at the gate, and logged.',
      'error',
    ),
  );
}

function s12(): SceneSpec {
  const nodes = [
    user('idle'),
    agent([cell('contract', 'schema+enum+cap', 'locked')], 'steady state', 'active'),
    model('constrained + described', 'active'),
    schema('rejects = 41 · executes = 0 bad', 'hit'),
    exec('allowlist only', 'locked'),
    obs('telemetry visible', 'hit', [cell('schema errors', 'per tool · per week', 'hit')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-agent-schema': { state: 'active' },
    'e-schema-obs': { state: 'active' },
    'e-schema-exec': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-recap', 'request', 210, 205, 'query', 'moving')],
    callout(
      40,
      356,
      'Contract checklist: poka-yoke schema · validate before side\neffects · constrain decoding · capped repair (2, then human) ·\ntool names on an allowlist. And keep schema-error telemetry visible.',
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
    id: 'stc-01',
    beat: 'problem',
    label: 'String where cents belong',
    description:
      'The model drafts refund_create with amount: "$49.99" — a display string where the executor expects integer cents. The call is invoked raw and crashes mid-side-effect.',
    codeRef: { snippetId: 'exec-trace', highlightLines: [1, 2] },
    metrics: { toolCalls: 1, estCostUsd: 0.007, latencyMs: 1600 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Hosted tool-use APIs hand you model-authored JSON and expect the app to treat it as untrusted input until validated.',
        sourceId: 'anthropic-tool-use',
      },
    ],
  },
  {
    id: 'stc-02',
    beat: 'problem',
    label: 'Hallucinated enum value',
    description:
      'Next call invents action: "email_all_customers" — not a legal value. A free-form string field accepts the hallucination; only the executor discovers the truth, by crashing on it.',
    codeRef: { snippetId: 'exec-trace', highlightLines: [3, 4] },
    metrics: { toolCalls: 1, estCostUsd: 0.002, latencyMs: 300 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Without a schema-enforcing mode, sampled arguments can drift from the documented shape — the docs present structured outputs precisely as the fix.',
        sourceId: 'openai-structured-outputs',
      },
    ],
  },
  {
    id: 'stc-03',
    beat: 'problem',
    label: 'Blind retry repeats the same args',
    description:
      'The retry loop resends byte-identical malformed arguments and gets byte-identical failures: 3 calls, $0.021, 4.2 s of idempotent waste — the model was never told what broke.',
    codeRef: { snippetId: 'exec-trace', highlightLines: [5] },
    metrics: { toolCalls: 3, retries: 2, estCostUsd: 0.021, latencyMs: 4200 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'In MCP-style runtimes the tool registry is the contract surface; retrying a call nobody validated repeats the identical schema violation.',
        sourceId: 'mcp-tools',
      },
    ],
  },
  {
    id: 'stc-04',
    beat: 'technique',
    label: 'Poka-yoke schema',
    description:
      'Redesign the contract so mistakes are impossible to express: amount_cents as a bounded integer, a closed action enum, required fields, additionalProperties false. fee_note is renamed add_account_note after observed misuse.',
    codeRef: { snippetId: 'refund-schema', highlightLines: [5, 6, 9, 10] },
    metrics: {},
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Writing tools for agents: shrink the space of wrong calls with unambiguous names, constraints, and descriptions — design the interface before defending it.',
        sourceId: 'anthropic-writing-tools',
      },
    ],
  },
  {
    id: 'stc-05',
    beat: 'technique',
    label: 'Validate before side effects',
    description:
      'A pre-execution gate validates every tool call against the schema and rejects with field-level errors. The executor sits behind the wall: a bad call now costs a log entry, not a refund.',
    codeRef: { snippetId: 'gate-config', highlightLines: [1, 2, 3] },
    metrics: { toolCalls: 0, latencyMs: 15, cacheHits: 0 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'The MCP spec ships an inputSchema per tool so any client can validate arguments before the server performs effects.',
        sourceId: 'mcp-tools',
      },
    ],
  },
  {
    id: 'stc-06',
    beat: 'technique',
    label: 'Constrained decoding',
    description:
      'Move validation into generation: structured outputs (hosted) or guided decoding (vLLM) mask the token stream so emitted arguments parse and conform by construction.',
    codeRef: { snippetId: 'gate-config', highlightLines: [8, 9] },
    metrics: { toolCalls: 1, estCostUsd: 0.004, latencyMs: 1450 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'vLLM structured outputs apply a grammar/JSON-schema mask to sampling — validity is enforced token-by-token on self-hosted models.',
        sourceId: 'vllm-structured-outputs',
      },
    ],
  },
  {
    id: 'stc-07',
    beat: 'technique',
    label: 'Repair loop with a cap',
    description:
      'When the gate still rejects, echo the structured error back to the model — once. Max 2 attempts, then escalate to a human. The cap is what separates repair from a retry storm.',
    codeRef: { snippetId: 'gate-config', highlightLines: [4, 5, 6] },
    metrics: { retries: 1, toolCalls: 1, estCostUsd: 0.006, latencyMs: 2400 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Structured-output docs pair strict mode with a bounded repair prompt for the residual non-compliant cases.',
        sourceId: 'openai-structured-outputs',
      },
    ],
  },
  {
    id: 'stc-08',
    beat: 'insight',
    label: 'Rejects are cheap, wrong calls are not',
    description:
      'Cost asymmetry: one gate rejection is ~$0.006 of tokens; one executed wrong refund is a ~$40k incident. The wall must live before the side effect, because after it you are writing postmortems.',
    codeRef: { snippetId: 'exec-trace', highlightLines: [7] },
    metrics: {},
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Tool-authoring guidance: agents inherit the blast radius of every tool you expose; validation placement bounds it.',
        sourceId: 'anthropic-writing-tools',
      },
    ],
  },
  {
    id: 'stc-09',
    beat: 'insight',
    label: 'Descriptions are prompt surface',
    description:
      'Tool names, descriptions, and examples are model input. The fee_note → add_account_note rename plus worked examples cut schema errors 14% — interface text moves call accuracy as much as schema rules do.',
    codeRef: { snippetId: 'refund-schema', highlightLines: [2, 10] },
    metrics: {},
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Writing effective tools treats descriptions as prompts to evaluate and iterate, not static metadata.',
        sourceId: 'anthropic-writing-tools',
      },
      {
        runtime: 'agent-runtime',
        summary:
          'MCP best practices spell out naming and description conventions for tool discoverability and correct calls.',
        sourceId: 'mcp-authoring-tools',
      },
    ],
  },
  {
    id: 'stc-10',
    beat: 'case',
    label: 'One-shot valid call',
    description:
      'After the refactor the same refund request emits order A-2291, amount_cents 4999, action refund_order — first pass through the gate, executes once, receipt filed, no repair loop entered.',
    codeRef: { snippetId: 'exec-trace', highlightLines: [9, 10] },
    metrics: { toolCalls: 1, estCostUsd: 0.005, latencyMs: 1500 },
  },
  {
    id: 'stc-11',
    beat: 'case',
    label: 'export_all_pii blocked',
    description:
      'An injected side-task steers the agent toward a tool named export_all_pii. The enum and executor allowlist never contained it: rejected at the gate before any capability is reached, and flagged in the log.',
    codeRef: { snippetId: 'exec-trace', highlightLines: [6, 7] },
    metrics: { toolCalls: 0, latencyMs: 9 },
  },
  {
    id: 'stc-12',
    beat: 'recap',
    label: 'Contract checklist + visible telemetry',
    description:
      'The standing contract: poka-yoke schema, validate before side effects, constrained decoding, capped repair (2 then human), allowlisted tool names — with per-tool schema-error telemetry rendered every week.',
    codeRef: { snippetId: 'gate-config', highlightLines: [7] },
    metrics: { cacheHits: 0 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Tool-use docs recommend logging every call and its validation outcome; telemetry is what tells you which field keeps failing.',
        sourceId: 'anthropic-tool-use',
      },
    ],
  },
];

// ---------- snippets ----------

const snippets: Lesson['snippets'] = {
  'refund-schema': {
    lang: 'json',
    title: 'refund_create · poka-yoke input schema',
    code: `{
  "name": "refund_create",
  "input_schema": {
    "type": "object",
    "required": ["order_id", "amount_cents", "action"],
    "additionalProperties": false,
    "properties": {
      "order_id": {"type": "string", "pattern": "^A-[0-9]{4}$"},
      "amount_cents": {"type": "integer", "minimum": 0, "maximum": 500000},
      "action": {"enum": ["refund_order", "refund_partial", "add_account_note"]}
    }
  }
}`,
  },
  'exec-trace': {
    lang: 'text',
    title: 'Trace: malformed calls → gate → one-shot pass',
    code: `→ tool_call refund_create {"amount": "$49.99", "action": "email_all_customers"}
  ✗ executor threw: unexpected kwarg 'amount' (side effect attempted)
→ tool_call refund_create {"order_id": "A-2291", "action": "email_all_customers"}
  ✗ validator: action not in enum [refund_order, refund_partial, add_account_note]
→ blind retry: byte-identical args → identical crash ×3 (retries: 3, cost: $0.021)
:: poka-yoke schema loaded (enum, amount_cents: integer, additionalProperties: false)
→ schema gate: REJECT before side effects · validator log #7741
→ repair pass: structured error echoed to model (attempt 1/2)
→ tool_call refund_create {"order_id":"A-2291","amount_cents":4999,"action":"refund_order"}
✓ gate pass → executor 200 · receipt filed`,
  },
  'gate-config': {
    lang: 'yaml',
    title: 'Tool gate + repair-loop config',
    code: `tool_gate:
  schema_check: strict
  before_side_effects: true
  on_invalid: repair_once
  max_repair_attempts: 2
  then: escalate_to_human
  allowlist: [refund_create, refund_status, add_account_note]
  decoding:
    mode: structured_outputs`,
  },
};

// ---------- lesson export ----------

export const lesson: Lesson = {
  id: 'structured-tool-contracts',
  title: 'Tool Schema Contracts & Structured Output',
  minutes: 12,
  difficulty: 'intermediate',
  blurb: 'Poka-yoke schemas, repair loops, and validated arguments.',
  prereqs: ['tool-loop-deadlock'],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [
    source('openai-structured-outputs'),
    source('vllm-structured-outputs'),
    source('mcp-tools'),
    source('mcp-authoring-tools'),
    source('anthropic-tool-use'),
    source('anthropic-writing-tools'),
  ],
  checkpointQuestion: {
    prompt:
      'A tool call fails schema validation at the gate. Which handling matches the contract design shown here?',
    options: [
      'Retry the identical call up to 5 times — transient failures are common',
      'Execute it anyway and let the executor return a friendly error',
      'Feed the structured validation error back for at most 2 repair attempts, then escalate to a human — before any side effect',
      'Drop the call silently and ask the user to rephrase',
    ],
    correctIndex: 2,
    explanation:
      'Identical retries waste spend, executing invalid args puts the blast radius past the wall, and silent drops look like gaslighting. A pre-side-effect gate with a capped repair loop fails fast and visibly.',
  },
};
