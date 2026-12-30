// Exemplar lesson: planner-executor-loops — "Planner–Executor–Observer Loops".
// Deterministic scene builder (§4.3): pure function of stepIndex.

import { edge, node, patchMany, scene, callout, tok } from '../../scenes/common';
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

function task(state?: NodeState): SceneNode {
  return node('task', 'message', 'Task Brief', 24, 190, 160, 64, { sublabel: 'goal + budget', state });
}

function planner(state?: NodeState, sublabel?: string): SceneNode {
  return node('planner', 'tool', 'Planner', 260, 80, 190, 64, {
    sublabel: sublabel ?? 'typed steps',
    state,
  });
}

function executor(state?: NodeState, sublabel?: string): SceneNode {
  return node('executor', 'tool', 'Executor', 260, 220, 190, 64, {
    sublabel: sublabel ?? 'one step at a time',
    state,
  });
}

function workers(state?: NodeState, sublabel?: string): SceneNode {
  return node('workers', 'tool', 'Worker Pool', 520, 284, 190, 56, {
    sublabel: sublabel ?? 'parallel branches',
    state,
  });
}

function observer(state?: NodeState, sublabel?: string): SceneNode {
  return node('observer', 'judge', 'Observer', 520, 150, 190, 64, {
    sublabel: sublabel ?? 'criteria check',
    state,
  });
}

function budget(state?: NodeState, sublabel?: string): SceneNode {
  return node('budget', 'checkpoint', 'Budget Meter', 770, 20, 180, 56, {
    sublabel: sublabel ?? '5 steps · $0.05',
    state,
  });
}

function answer(state?: NodeState, sublabel?: string): SceneNode {
  return node('answer', 'message', 'Result', 770, 150, 180, 64, { sublabel, state });
}

// ---------- edges ----------

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-task-plan', 'task', 'planner', 'prompt-flow'),
    edge('e-plan-exec', 'planner', 'executor', 'tool-call', { label: 'step n' }),
    edge('e-exec-obs', 'executor', 'observer', 'retrieval', { label: 'observation' }),
    edge('e-obs-plan', 'observer', 'planner', 'fallback', { label: 'revise' }),
    edge('e-obs-answer', 'observer', 'answer', 'prompt-flow', { label: 'done' }),
    edge('e-plan-workers', 'planner', 'workers', 'tool-call', { label: 'fan-out' }),
    edge('e-workers-obs', 'workers', 'observer', 'retrieval', { label: 'branches' }),
    edge('e-exec-budget', 'executor', 'budget', 'checkpoint', { label: 'meter' }),
    edge('e-budget-answer', 'budget', 'answer', 'fallback', { label: 'exhausted → partial' }),
  ];
}

// ---------- per-step scenes ----------

function s1(): SceneSpec {
  return scene(
    [task('active'), planner('conflict', 'plan+act+report'), executor('conflict'), workers('idle'), observer('idle'), budget('idle', 'no caps'), answer('conflict')],
    patchMany(baseEdges(), { 'e-task-plan': { state: 'active' }, 'e-plan-exec': { state: 'conflict' } }),
    [tok('t-mega', 'turn 4', 222, 150, 'query', 'blocked')],
    callout(
      40,
      356,
      'One giant prompt plans and acts in a single breath.\nBy step 4 the model has forgotten step 1.\nNothing records what done was supposed to mean.',
      'warn',
    ),
  );
}

function s2(): SceneSpec {
  return scene(
    [task('active'), planner('conflict'), executor('conflict'), workers('idle'), observer('conflict'), budget('conflict', 'no cap · +$0.02'), answer()],
    patchMany(baseEdges(), { 'e-plan-exec': { state: 'conflict' }, 'e-obs-plan': { state: 'conflict' }, 'e-exec-budget': { state: 'conflict' } }),
    [tok('t-spin', 'revise ∞', 585, 120, 'query', 'moving')],
    callout(
      40,
      356,
      'No stop condition: the loop re-plans forever.\nMax steps? Nobody set one. Budget? Nobody capped it.\nThe burn rate is invisible until the invoice lands.',
      'error',
    ),
  );
}

function s3(): SceneSpec {
  return scene(
    [task('active'), planner('active'), executor('active'), workers('idle'), observer('active'), budget('idle'), answer()],
    patchMany(baseEdges(), { 'e-task-plan': { state: 'active' }, 'e-plan-exec': { state: 'active' }, 'e-exec-obs': { state: 'active' } }),
    [tok('t-step1', 'step s1', 470, 230, 'tool-req', 'moving')],
    callout(
      40,
      356,
      'Three roles, one loop: plan, execute, observe.\nThe executor runs a single step per turn.\nThe observer grades it before anything else moves.',
      'info',
    ),
  );
}

function s4(): SceneSpec {
  return scene(
    [task('active'), planner('mutated', 'goal · done_when · budget'), executor('idle'), workers('idle'), observer('active', 'rubric loaded'), budget('active', '5 steps · $0.05'), answer()],
    patchMany(baseEdges(), { 'e-task-plan': { state: 'active' }, 'e-exec-budget': { state: 'active' } }),
    [tok('t-json', 'plan v2', 222, 120, 'write', 'moving')],
    callout(
      40,
      356,
      'The plan is data the executor cannot argue with.\nEvery step carries a tool id and a done_when predicate.\nThe budget lives inside the plan, not in a prompt comment.',
      'info',
    ),
  );
}

function s5(): SceneSpec {
  return scene(
    [task(), planner('active', 'orchestrator'), executor('idle'), workers('active', 'w1 ∥ w2'), observer('active'), budget('active', '2/5 steps'), answer()],
    patchMany(baseEdges(), { 'e-plan-workers': { state: 'active' }, 'e-workers-obs': { state: 'active' } }),
    [tok('t-w1', 'branch s1', 470, 264, 'tool-req', 'moving'), tok('t-w2', 'branch s2', 470, 302, 'tool-req', 'moving')],
    callout(
      40,
      356,
      'Independent steps fan out to worker branches.\nA synthesis pass merges observations into one report line.\nWall clock drops when branches share no dependencies.',
      'info',
    ),
  );
}

function s6(): SceneSpec {
  return scene(
    [task(), planner('active'), executor('active', 'allowlist check'), workers('conflict', 'csv.export ∉ manifest'), observer('idle'), budget('idle'), answer()],
    patchMany(baseEdges(), { 'e-plan-workers': { state: 'conflict', label: '∉ allowlist' }, 'e-exec-budget': { state: 'active' } }),
    [tok('t-deny', 'unknown tool', 455, 250, 'tool-req', 'blocked')],
    callout(
      40,
      356,
      'Steps bind to declared tools from the MCP manifest.\nUnknown ids fail validation before any network call.\nThe planner cannot improvise a tool that was never offered.',
      'info',
    ),
  );
}

function s7(): SceneSpec {
  return scene(
    [task(), planner('mutated', 'plan v2'), executor('active'), workers('idle'), observer('active'), budget('active', '4/5 · $0.038'), answer()],
    patchMany(baseEdges(), { 'e-plan-exec': { state: 'active', label: 's2b' }, 'e-exec-obs': { state: 'active' }, 'e-obs-plan': { state: 'active', label: 'revise 1/1' } }),
    [tok('t-rev', 'revise 1/1', 585, 120, 'query', 'done')],
    callout(
      40,
      356,
      'Stop conditions: max 5 steps, $0.05 budget,\nrevise only when done_when fails — once per step.\nThe budget meter is a checkpoint the executor cannot talk past.',
      'ok',
    ),
  );
}

function s8(): SceneSpec {
  return scene(
    [task(), planner('hit'), executor('hit'), workers('hit', 'branches merged'), observer('hit', 'all done_when ✓'), budget('hit', '4/5 · $0.038'), answer('active', 'gate opening')],
    patchMany(baseEdges(), { 'e-exec-obs': { state: 'active' }, 'e-workers-obs': { state: 'active' }, 'e-obs-answer': { state: 'active', label: 'verified' } }),
    [tok('t-verify', 'verified', 700, 175, 'read', 'done')],
    callout(
      40,
      356,
      'Completion = the observer checking every done_when.\nThe report only opens a verified gate.\nA confident self-declaration closes nothing.',
      'ok',
    ),
  );
}

function s9(): SceneSpec {
  return scene(
    [task('active'), planner('conflict', 'revises 3/3'), executor('conflict'), workers('idle'), observer('conflict'), budget('conflict', 'revise 3/3 spent'), answer('idle', 'parked · owner set')],
    patchMany(baseEdges(), { 'e-plan-exec': { state: 'conflict' }, 'e-obs-plan': { state: 'conflict', label: 'revise 3/3' } }),
    [tok('t-park', 'partial ✎', 820, 240, 'write', 'waiting')],
    callout(
      40,
      356,
      'Done criteria kept failing; the revise budget hit 3/3.\nThe task parks with a partial report and a named owner.\nDisclosure beats spinning until the bill arrives.',
      'error',
    ),
  );
}

function s10(): SceneSpec {
  return scene(
    [task('active'), planner('idle'), executor('dead', 'identical ×3 · broken'), workers('conflict'), observer('conflict', 'dup detector'), budget('active', 'k=2 tripped'), answer('mutated', 'partial + disclosure')],
    patchMany(baseEdges(), { 'e-plan-exec': { state: 'conflict' }, 'e-exec-budget': { state: 'conflict' }, 'e-budget-answer': { state: 'active', label: 'exhausted → partial' } }),
    [tok('t-dup', 'same call #3', 455, 236, 'tool-req', 'blocked')],
    callout(
      40,
      356,
      'The observer saw the same call three times over.\nThe dup-guard trips — the tool-loop-deadlock signature.\nThe breaker yields a partial answer, budget disclosed.',
      'error',
    ),
  );
}

function s11(): SceneSpec {
  return scene(
    [task(), planner('hit', 'plan v2 ✓'), executor('hit'), workers('hit'), observer('hit'), budget('hit', '4/5 · $0.038'), answer('hit', 'verified')],
    patchMany(baseEdges(), { 'e-exec-obs': { state: 'active' }, 'e-obs-answer': { state: 'active' } }),
    [],
    callout(
      40,
      356,
      'Plan → execute → observe as separate roles.\nTyped steps, hard budgets, revision against criteria only.\nBreak the loop before it breaks your bill.',
      'ok',
    ),
  );
}

function s12(): SceneSpec {
  return scene(
    [task(), planner('hit', 'plan v2 ✓'), executor('hit'), workers('hit'), observer('hit'), budget('hit', '4/5 · $0.038'), answer('hit', 'verified + disclosed')],
    patchMany(baseEdges(), { 'e-exec-obs': { state: 'active' }, 'e-obs-answer': { state: 'active' }, 'e-budget-answer': { state: 'dashed', label: 'budget noted in report' } }),
    [],
    callout(
      40,
      356,
      'Checklist: typed steps, bound tools, hard budgets.\nA dup-call breaker and a verification gate on done.\nPartial answers that disclose spend and remaining work.',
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
    id: 'pe-01',
    beat: 'problem',
    label: 'One prompt does everything',
    description:
      'A single prompt plans, acts, and reports in one breath. Attention drifts across steps and early decisions rot.',
    codeRef: { snippetId: 'trace-planner', highlightLines: [1, 2] },
    metrics: { tokensIn: 3200, estCostUsd: 0.015, latencyMs: 3100 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary: 'ReAct establishes the floor: reason → act → observe as distinct turns.',
        sourceId: 'react-2023',
      },
    ],
  },
  {
    id: 'pe-02',
    beat: 'problem',
    label: 'Unbounded loop',
    description:
      'No stop condition: the loop re-plans forever, and the model is happy to report “done” whenever it feels like it. Nothing in the system knows what completion was supposed to mean.',
    codeRef: { snippetId: 'trace-planner', highlightLines: [3, 4] },
    metrics: { toolCalls: 4, retries: 4, estCostUsd: 0.021, latencyMs: 4200 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary: 'Cap model turns in app code — the provider will happily loop with you.',
        sourceId: 'anthropic-tool-use',
      },
    ],
  },
  {
    id: 'pe-03',
    beat: 'technique',
    label: 'Split the roles',
    description:
      'Plan, execute, observe as separate roles: the planner emits steps, the executor runs one at a time, the observer grades each against the step’s criteria.',
    codeRef: { snippetId: 'plan-json', highlightLines: [3, 4, 5] },
    metrics: { toolCalls: 1, estCostUsd: 0.004, latencyMs: 1100 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary: 'Constrained decoding keeps the plan JSON valid on your own stack.',
        sourceId: 'vllm-structured-outputs',
      },
    ],
  },
  {
    id: 'pe-04',
    beat: 'technique',
    label: 'Typed plan v2',
    description:
      'The plan is structured data: {goal, steps[{id, action, tool, done_when}], budget{max_steps, max_cost}}. Done-when is a per-step predicate and the budget travels inside the plan, not in a prompt comment.',
    codeRef: { snippetId: 'plan-json', highlightLines: [2, 9, 10, 11] },
    metrics: { toolCalls: 1, tokensIn: 600, estCostUsd: 0.003, latencyMs: 700 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'The baseline workflow taxonomy treats planning as an explicit, inspectable artifact — typed output makes it machine-checkable before anything runs.',
        sourceId: 'anthropic-building-agents',
      },
    ],
  },
  {
    id: 'pe-05',
    beat: 'technique',
    label: 'Fan-out with synthesis',
    description:
      'Independent steps run as parallel worker branches under the orchestrator; a synthesis pass merges observations into one report line. Fan-out shortens wall-clock time only when branches have no dependencies.',
    codeRef: { snippetId: 'fanout-json', highlightLines: [3, 4, 5, 6, 7] },
    metrics: { toolCalls: 2, latencyMs: -900, estCostUsd: 0.006 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Orchestrator-workers: a central LLM decomposes dynamically, delegates in parallel, and a synthesizer merges results for the user.',
        sourceId: 'anthropic-building-agents',
      },
    ],
  },
  {
    id: 'pe-06',
    beat: 'technique',
    label: 'Bind steps to declared tools',
    description:
      'Every step names a tool from an allowlisted manifest, and unknown ids fail validation before any network call. Clear tool names and descriptions are what let the planner pick the right binding in the first place.',
    codeRef: { snippetId: 'plan-json', highlightLines: [4, 6] },
    metrics: {},
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary: 'MCP servers publish tools with schemas; a step that references an undeclared tool id is rejected at plan time, not runtime.',
        sourceId: 'mcp-tools',
      },
      {
        runtime: 'agent-runtime',
        summary: 'Naming and description best practices exist because the planner selects tools the way humans read a menu — ambiguity becomes a misbinding.',
        sourceId: 'mcp-authoring-tools',
      },
    ],
  },
  {
    id: 'pe-07',
    beat: 'insight',
    label: 'Stop conditions',
    description:
      'Max 5 steps, $0.05 budget, revise only when done_when fails — and at most once per step. The meter is a checkpoint the executor cannot talk past.',
    codeRef: { snippetId: 'stop-yaml', highlightLines: [1, 2, 3] },
    metrics: { retries: 1, estCostUsd: 0.003, latencyMs: 800 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary: 'Durable execution parks between steps and resumes with full state; deadlines are enforced by the runtime, not the prompt.',
        sourceId: 'temporal-activities',
      },
    ],
  },
  {
    id: 'pe-08',
    beat: 'insight',
    label: 'Verification-gated completion',
    description:
      'Completion is the observer checking every step’s done_when predicate — not the model declaring itself finished. The report only opens a verified gate; vibes never close the loop.',
    codeRef: { snippetId: 'stop-yaml', highlightLines: [7] },
    metrics: { toolCalls: 1, latencyMs: 300 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'In production multi-agent systems the lead agent evaluates subagent outputs against explicit criteria before the result is surfaced.',
        sourceId: 'anthropic-multi-agent',
      },
    ],
  },
  {
    id: 'pe-09',
    beat: 'case',
    label: 'Revise budget exhausted',
    description:
      'Done criteria kept failing and the revision budget hit 3/3. The loop parks the task with a partial answer, the spend so far, and an owner — disclosure instead of a confident shrug.',
    codeRef: { snippetId: 'plan-json', highlightLines: [9, 10] },
    metrics: { retries: 2, estCostUsd: 0.006, latencyMs: 900 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary: 'Durable execution parks the workflow; a human resumes it with full state.',
        sourceId: 'temporal-activities',
      },
      {
        runtime: 'agent-runtime',
        summary: 'In a graph runtime the parked plan and its step statuses persist as checkpointed thread state, so nothing is lost between revision and rescue.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'pe-10',
    beat: 'case',
    label: 'Duplicate calls trip the breaker',
    description:
      'The observer caught the executor issuing the identical tool call three times — the runaway signature covered in the tool-loop-deadlock lesson. A repeat detector breaks after k identical calls and the loop returns a partial answer with the budget and remaining gaps disclosed.',
    codeRef: { snippetId: 'stop-yaml', highlightLines: [4, 5, 6] },
    metrics: { retries: 0, estCostUsd: 0.004, latencyMs: 1200 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Without new reasoning a repeated action reproduces the same observation — ReAct-style traces make identical consecutive calls externally detectable.',
        sourceId: 'react-2023',
      },
    ],
  },
  {
    id: 'pe-11',
    beat: 'recap',
    label: 'Loop decision rule',
    description:
      'Plan, execute, and observe as separate roles with typed steps, hard budgets, and criteria-driven revision.',
    codeRef: { snippetId: 'trace-planner', highlightLines: [5, 9] },
    metrics: {},
  },
  {
    id: 'pe-12',
    beat: 'recap',
    label: 'Loop checklist',
    description:
      'Checklist: typed plan with per-step done_when, allowlisted tool bindings, step/cost caps, a dup-call breaker, and partial answers that disclose spend and remaining work.',
    codeRef: { snippetId: 'stop-yaml', highlightLines: [7, 8] },
    metrics: {},
  },
];

// ---------- snippets ----------

const snippets: Lesson['snippets'] = {
  'plan-json': {
    lang: 'json',
    title: 'Typed plan v2 (goal · done_when · budget)',
    code: `{
  "goal": "Reconcile October invoices vs ledger",
  "steps": [
    { "id": "s1", "action": "fetch_invoices", "tool": "erp.invoices.list",
      "args": { "month": "2026-10" }, "done_when": "count > 0" },
    { "id": "s2", "action": "match_ledger", "tool": "ledger.match",
      "args": { "tolerance_cents": 0 }, "done_when": "unmatched < 5" }
  ],
  "budget": { "max_steps": 5, "max_cost": 0.05 },
  "revise": { "max_per_step": 1, "on_exhausted": "partial_answer_with_disclosure" },
  "loop_guard": { "break_after_identical_calls": 2 }
}`,
  },
  'trace-planner': {
    lang: 'text',
    title: 'Redacted trace: mega-prompt vs typed loop',
    code: `:: single mega-prompt baseline (plan+act+report inline)
→ turn3: re-fetched invoices "for context" · +1,900 tok
→ turn5: erp.fetch retried identical ×3 · no stop condition
✓ model self-reports done — observer never graded it
:: typed loop loaded: plan v2 + budget + loop_guard
→ s1 fetch_invoices → 214 rows ✓ (done_when met)
→ s2 match_ledger → 9 unmatched ✗ → revise 1/1
→ s2b ∥ s2 workers → 3 unmatched ✓ → synthesis merges
✓ report: 4 steps of 5 · $0.038 of $0.05 · dup-guard broke 0 loops`,
  },
  'fanout-json': {
    lang: 'json',
    title: 'Orchestrator fan-out record',
    code: `{
  "orchestrator": "planner-v2",
  "fan_out": [
    { "worker": "w1", "tool": "erp.invoices.list", "done_when": "count > 0", "result": "214 rows ✓" },
    { "worker": "w2", "tool": "ledger.match", "done_when": "unmatched < 5", "result": "9 ✗" }
  ],
  "synthesis": "group unmatched by counterparty → retry s2 scoped",
  "budget_used": { "steps": 4, "cost_usd": 0.038 }
}`,
  },
  'stop-yaml': {
    lang: 'yaml',
    title: 'Stop conditions & guards',
    code: `stop_conditions:
  plan: { max_steps: 5, max_cost_usd: 0.05 }
  revise: { max_per_step: 1 }
  loop_guard:
    break_after_identical_calls: 2
    on_break: park_with_partial_answer
  completion: done_when_all_steps   # never the model's own claim
  disclosure: include_steps_tools_and_spend`,
  },
};

// ---------- lesson export ----------

export const lesson: Lesson = {
  id: 'planner-executor-loops',
  title: 'Planner–Executor–Observer Loops',
  minutes: 12,
  difficulty: 'intermediate',
  blurb: 'Typed plan steps, observation-driven revision, and the stop conditions that prevent deadlocks.',
  prereqs: ['tool-loop-deadlock'],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [
    source('react-2023'),
    source('anthropic-building-agents'),
    source('anthropic-multi-agent'),
    source('anthropic-tool-use'),
    source('vllm-structured-outputs'),
    source('temporal-activities'),
    source('langgraph-memory'),
    source('mcp-tools'),
    source('mcp-authoring-tools'),
  ],
  checkpointQuestion: {
    prompt:
      'The observer sees done_criteria fail on step 2 of 5, with budget remaining. What should the planner do?',
    options: [
      'Declare the task complete and report partial results',
      'Revise the plan (e.g., add a grouping step) and continue within budget',
      'Restart from step 1 with the original plan',
      'Keep revising indefinitely until the criteria pass',
    ],
    correctIndex: 1,
    explanation:
      'Observation-driven revision with hard caps (steps, cost) is the loop discipline; unbounded revision is exactly the deadlock this lesson prevents.',
  },
};
