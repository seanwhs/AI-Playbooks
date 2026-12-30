// Runtime-mode comparison: hosted API vs open weights vs agent runtime,
// plus concern-driven choice rules and grounded workflow patterns.

export interface ModeRow {
  label: string;
  /** Ordered [hosted-api, open-weights, agent-runtime]. */
  values: [string, string, string];
}

export const MODE_MATRIX: ModeRow[] = [
  {
    label: 'Setup cost',
    values: [
      'Days: an API key and a prompt; no infra to own.',
      'Weeks: GPUs, serving stack (vLLM/SGLang), autoscaling and quota plans.',
      'Weeks: durable-execution or graph runtime, state stores, workers and deploys.',
    ],
  },
  {
    label: 'Marginal cost',
    values: [
      'Per-token, front-loaded discounts via prompt/context caching; you pay the provider margin.',
      'Per-GPU-hour: flat cost curve, cheapest at sustained high volume, wasteful at trickle.',
      'API tokens plus workflow overhead: checkpoints, timers and signals per step.',
    ],
  },
  {
    label: 'Latency control',
    values: [
      'Provider-side: queueing, TTFT and eviction are their decision, not yours.',
      'Full control: KV/prefix caching, batching and model size are tunable knobs.',
      'Async by design: long steps run in the background; users wait on resumable workflows, not HTTP calls.',
    ],
  },
  {
    label: 'Quality ceiling',
    values: [
      'Frontier models out of the box; best-in-class reasoning without training.',
      'Whatever your best fine-tuned small model beats on your evals — often wins narrow tasks, lags on hard reasoning.',
      'Ceiling is orchestration quality: plans, tools and retries multiply (or erase) the base model’s score.',
    ],
  },
  {
    label: 'Privacy',
    values: [
      'Data leaves your VPC; mitigate with ZDR agreements and retention controls.',
      'Weights run inside your perimeter; nothing user-side crosses the boundary.',
      'Follows where the model runs, but state (histories, checkpoints) lives in your DB — encrypt it too.',
    ],
  },
  {
    label: 'Compliance levers',
    values: [
      'Provider attestations, logging controls, region pinning, content filters.',
      'Self-attested: you own auditing, model cards, change control and evidence.',
      'Replayability: every run is an auditable event history with approvals and receipts.',
    ],
  },
  {
    label: 'Lock-in',
    values: [
      'Prompt formats, cache breakpoints and eval harnesses drift per vendor.',
      'Low on weights, high on ops: your tuning and serving stack become the moat and the anchor.',
      'High on workflow code: logic lives in your runtime definitions (graphs, activities).',
    ],
  },
  {
    label: 'When to choose',
    values: [
      'Ship this week, variable traffic, frontier quality needed.',
      'Steady heavy volume, data cannot leave, or a small model demonstrably wins.',
      'Multi-step, human-in-the-loop, pause/resume or crash-recoverable jobs.',
    ],
  },
];

export interface ChoiceRule {
  concern: string;
  pick: string;
  why: string;
}

export const CHOICE_RULES: ChoiceRule[] = [
  {
    concern: 'Ship this week',
    pick: 'Hosted API',
    why: 'Zero serving work; caching and structured-output modes cover the cheap reliability wins immediately.',
  },
  {
    concern: 'Own the stack / margin at scale',
    pick: 'Open weights (vLLM-class serving)',
    why: 'At sustained volume per-token list prices dominate the P&L; self-serving converts margin you can tune with prefix caching and batching.',
  },
  {
    concern: 'Multi-step with tools, pause/resume, retries',
    pick: 'Agent runtime',
    why: 'Durable workflows (Temporal/LangGraph-style) checkpoint each step, so a crash resumes instead of re-billing the whole run.',
  },
  {
    concern: 'Data must never be logged off-box',
    pick: 'Open weights, or hosted with zero-data-retention',
    why: 'Only in-perimeter inference gives you the privacy answer you can defend; hosted ZDR is the fallback where allowed.',
  },
  {
    concern: 'No eval infrastructure budget yet',
    pick: 'Hosted API first',
    why: 'Spend the scarce resource on golden datasets and gates; re-visit serving when volume, not evals, is the constraint.',
  },
  {
    concern: 'Long stable prompts, bursty re-use',
    pick: 'Hosted API with prompt caching',
    why: 'Cache breakpoints plus append-only turns give most of the economics without owning warm GPUs between bursts.',
  },
  {
    concern: 'Regulated approvals / human-in-the-loop',
    pick: 'Agent runtime',
    why: 'Wait-for-approval, timeouts and immutable receipts are workflow-state features, not something a single API call can promise.',
  },
  {
    concern: 'Narrow task a tuned small model already wins',
    pick: 'Open weights for that task; keep frontier for the rest',
    why: 'Route by confidence: cheap specialist handles volume, escalation cascade covers the hard tail.',
  },
];

export interface WorkflowPattern {
  name: string;
  pattern: string;
  when: string;
  lessonId: string;
  sourceIds: string[];
}

export const WORKFLOW_PATTERNS: WorkflowPattern[] = [
  {
    name: 'Prompt chaining',
    pattern: 'Split a task into sequential calls; each step’s validated output feeds the next.',
    when: 'Clear subtasks where accuracy beats speed and each hop is checkable.',
    lessonId: 'planner-executor-loops',
    sourceIds: ['anthropic-building-agents'],
  },
  {
    name: 'Routing',
    pattern: 'Classify the input first, then dispatch to the tier or prompt suited to it.',
    when: 'Mixed traffic where a cheap model handles most intents and a few need escalation.',
    lessonId: 'model-router-cascade',
    sourceIds: ['routellm', 'anthropic-building-agents'],
  },
  {
    name: 'Parallelization',
    pattern: 'Fan out independent sections/queries concurrently, then vote or merge results.',
    when: 'Wide tasks with no shared state between branches — and a budget you can spend on speed.',
    lessonId: 'planner-executor-loops',
    sourceIds: ['anthropic-multi-agent'],
  },
  {
    name: 'Orchestrator–workers',
    pattern: 'A lead model dynamically decomposes the task and delegating to fresh-context workers.',
    when: 'Subtasks unknown up front; coordination state must stay out of every worker.',
    lessonId: 'planner-executor-loops',
    sourceIds: ['anthropic-building-agents', 'anthropic-multi-agent'],
  },
  {
    name: 'Evaluator–optimizer',
    pattern: 'One model checks output against a rubric; another regenerates until it passes.',
    when: 'Quality is subjective enough to grade but not to rule — and loops have attempt caps.',
    lessonId: 'judge-bias-calibration',
    sourceIds: ['anthropic-building-agents', 'helm'],
  },
  {
    name: 'Agent loop',
    pattern: 'Think → act via tools → observe, repeating toward a goal with stop conditions.',
    when: 'Open-ended, tool-shaped tasks; budget steps and pair with breakers and idempotency.',
    lessonId: 'tool-loop-deadlock',
    sourceIds: ['react-2023', 'mcp-tools'],
  },
  {
    name: 'Structured-output gate',
    pattern: 'Every hand-off passes through schema validation (constrained decoding) before acting.',
    when: 'Model output drives code, money or writes — parse failures must be refusals, not bugs.',
    lessonId: 'structured-tool-contracts',
    sourceIds: ['openai-structured-outputs', 'vllm-structured-outputs'],
  },
  {
    name: 'Semantic cache',
    pattern: 'Answer repeated-meaning queries from a version-stamped store keyed by intent.',
    when: 'High re-asked question volume where latency/cost dominates and freshness has an invalidation plan.',
    lessonId: 'semantic-cache-hit',
    sourceIds: ['weaviate-hybrid', 'anthropic-prompt-caching'],
  },
  {
    name: 'Fallback ladder',
    pattern: 'Deterministic descent: cached answer → cheaper tier → partial → human hand-off.',
    when: 'Any dependency that fails; each rung is chosen and logged, never silently swallowed.',
    lessonId: 'graceful-degradation',
    sourceIds: ['temporal-activities', 'owasp-llm-top10'],
  },
  {
    name: 'Break-glass approval',
    pattern: 'Irreversible or high-privilege actions halt for a named human with dry-run diff and receipt.',
    when: 'Blast radius includes deletion, payout or credentials — exactly the actions least privilege forbids.',
    lessonId: 'human-in-loop-break-glass',
    sourceIds: ['owasp-agentic-ai', 'nist-ai-rmf'],
  },
];
