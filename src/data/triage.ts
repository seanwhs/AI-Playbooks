// Triage runbook — symptom-first mapping from what users see to the layer
// that broke, with checks and mitigations grounded in the lessons.

export type TriageLayer =
  | 'orchestration'
  | 'retrieval'
  | 'model'
  | 'tools'
  | 'serving'
  | 'eval'
  | 'security'
  | 'cost';

export interface TriagePattern {
  id: string;
  symptom: string;
  layer: TriageLayer;
  suspects: string[];
  checks: string[];
  firstAction: string;
  mitigations: string[];
  lessonIds: string[];
  sourceIds: string[];
}

export const TRIAGE: TriagePattern[] = [
  {
    id: 'context-overflow',
    symptom: 'Requests start failing with context-length errors after long sessions',
    layer: 'orchestration',
    suspects: ['Unbounded history append', 'Tool results pasted verbatim', 'Retrieved docs re-added every turn'],
    checks: ['Trace token counts per turn — find where the slope changed', 'Confirm attached files/RAG payload size per call', 'Check whether compaction ever fired'],
    firstAction: 'Turn on a rolling window + summarization for the affected flow now; drop oldest non-pinned turns.',
    mitigations: ['Budget context per role (system/tools/history/retrieval)', 'Truncate or summarize tool output before append', 'Fail loudly with a degradation path instead of erroring'],
    lessonIds: ['context-compaction'],
    sourceIds: ['anthropic-context-windows', 'langgraph-memory'],
  },
  {
    id: 'summary-lost-in-middle',
    symptom: 'Answers ignore a rule the user stated early; summaries drop key facts',
    layer: 'model',
    suspects: ['Compaction summarized away a constraint', 'Key facts sit mid-context', 'Long diluted prompt (lost-in-middle)'],
    checks: ['Diff pinned state before vs after compaction', 'Move the missing fact to head/tail and re-run the failing case', 'Grep the transcript for when the fact last appeared'],
    firstAction: 'Re-state the lost constraint in the pinned prefix and re-test the exact failing session.',
    mitigations: ['Pin verbatim state that survives compaction', 'Order evidence: critical facts first and last', 'Have the summary step quote decisions it dropped'],
    lessonIds: ['context-compaction'],
    sourceIds: ['lost-in-middle', 'anthropic-context-engineering', 'langgraph-memory'],
  },
  {
    id: 'cache-miss-cost-storm',
    symptom: 'Hosted-API bill spikes while quality is unchanged',
    layer: 'cost',
    suspects: ['Cache breakpoint moved or omitted', 'Dynamic content injected into the prefix (dates, IDs)', 'Traffic gap exceeding TTL — cache went cold'],
    checks: ['Compare cached-read vs uncached-input token counts in usage logs', 'Hash the outgoing prompt prefix across calls — find the varying byte', 'Chart hit rate against request spacing (TTL expiry)'],
    firstAction: 'Restore the append-only prompt structure: freeze the stable prefix, move volatile content after the last breakpoint.',
    mitigations: ['Single stable system+tools prefix, breakpoint after it', 'Warm traffic or longer TTL for sparse flows', 'Alert on cache-hit-rate drop, not just spend'],
    lessonIds: ['prompt-cache-economy'],
    sourceIds: ['anthropic-prompt-caching', 'gemini-context-caching'],
  },
  {
    id: 'mid-eviction-cache-bust',
    symptom: 'Cost and latency jump after adding compaction/“smart trimming”',
    layer: 'cost',
    suspects: ['Eviction edits the middle of a cached prefix', 'Rebuilt summary changes earlier tokens', 'Tool results reordered between calls'],
    checks: ['Verify prefix tokens are byte-identical between consecutive calls', 'Correlate cache-miss timestamps with compaction events', 'Check whether eviction renumbers/rewrites history'],
    firstAction: 'Compact only at the tail (append-only discipline); keep the cached head immutable during a session.',
    mitigations: ['Evict oldest turns strictly after the cache breakpoint', 'Batch rewrites to session boundaries', 'Measure saved tokens vs forfeited cache discount'],
    lessonIds: ['prompt-cache-economy', 'context-compaction'],
    sourceIds: ['anthropic-prompt-caching', 'vllm-prefix-caching'],
  },
  {
    id: 'reranker-drift',
    symptom: 'Answer quality dipped silently; nothing errored and evals were green until recently',
    layer: 'retrieval',
    suspects: ['Reranker/embedding model version changed', 'Index grew past a quality knee', 'Query mix shifted after a launch'],
    checks: ['Run pinned golden retrieval probes — inspect rank changes, not just pass rate', 'Compare reranker version stamps in traces vs last known-good', 'Split failures: retrieval miss vs model miss'],
    firstAction: 'Freeze reranker/model versions in the deploy; roll back the newest version pin if drift onset matches it.',
    mitigations: ['Golden probes on every index/model change', 'Log per-stage retrieval scores and cutoff positions', 'Canary new reranker configs against the old on shadow traffic'],
    lessonIds: ['rag-hybrid-drift'],
    sourceIds: ['qdrant-hybrid', 'weaviate-hybrid', 'helm'],
  },
  {
    id: 'chunking-misses',
    symptom: 'Correct document retrieved yet the answer misses a detail inside it',
    layer: 'retrieval',
    suspects: ['Fact split across two chunk boundaries', 'Table/list item orphaned by fixed-size chunking', 'Child chunk matched but parent context never fetched'],
    checks: ['Inspect stored chunks around the missing fact — find the split', 'Re-chunk one doc with overlap and re-run the query', 'Check chunk size vs typical answer-support length'],
    firstAction: 'For the broken doc class, switch to structure-aware (section/heading) boundaries with overlap.',
    mitigations: ['Parent-child (small-to-big) retrieval', 'Late chunking for whole-document embedding models', 'Unit-test boundaries on exception-heavy templates'],
    lessonIds: ['chunking-strategy-drift'],
    sourceIds: ['langextract', 'qdrant-hybrid'],
  },
  {
    id: 'intent-mixup-cache',
    symptom: 'Users get an answer that fits a different question; near-duplicates return wrong cached replies',
    layer: 'retrieval',
    suspects: ['Semantic cache threshold too loose', 'Different intents share surface wording', 'Cache not keyed by intent/user/version'],
    checks: ['Pull the offending cache pair — compute their embedding similarity', 'Replay both intents with cache disabled; did it self-fix?', 'Audit cache key composition (intent, tenant, version)'],
    firstAction: 'Tighten the similarity threshold and add the intent label to the cache key today.',
    mitigations: ['Intent guard classifies before any cache lookup', 'Store version/tenant stamps and require equality', 'Instrument and review near-miss collisions'],
    lessonIds: ['semantic-cache-hit'],
    sourceIds: ['weaviate-hybrid', 'routellm'],
  },
  {
    id: 'retry-storm-deadlock',
    symptom: 'An agent loop hammers one tool; requests pile up and everything slows to a stall',
    layer: 'tools',
    suspects: ['No step/retry budget on the loop', 'Blind retries on a failing non-idempotent tool', 'Mutual waits between agent and queued jobs'],
    checks: ['Count tool calls per request in traces — find the cycle', 'Check retry policy: backoff? jitter? max attempts?', 'Identify side effects duplicated by retries'],
    firstAction: 'Cap iterations per request and stop the loop; return the partial result with what succeeded.',
    mitigations: ['Idempotency keys on all side-effecting calls', 'Exponential backoff + attempt limits in the runtime, not the prompt', 'Deadlock detection: same tool+args repeating N times trips a breaker'],
    lessonIds: ['tool-loop-deadlock'],
    sourceIds: ['temporal-activities', 'owasp-llm-top10'],
  },
  {
    id: 'breaker-stuck-open',
    symptom: 'One dependency keeps failing fast (“circuit open”) long after it recovered',
    layer: 'serving',
    suspects: ['Half-open probes always fail (one poison request)', 'Open timeout misconfigured/too long', 'Probe itself counts as a failure'],
    checks: ['Read breaker state history: successes vs probe outcomes', 'Test the dependency out-of-band with clean traffic', 'Check which errors count toward the failure threshold'],
    firstAction: 'Probe the dependency manually; if healthy, force one half-open transition off the hot path.',
    mitigations: ['Separate probe health checks from user traffic', 'Classify error types — client errors should not re-open the breaker', 'Alert on breaker-open duration as its own signal'],
    lessonIds: ['breaker-half-open-recovery', 'tool-loop-deadlock'],
    sourceIds: ['temporal-activities', 'owasp-llm-top10'],
  },
  {
    id: 'probe-flood',
    symptom: 'After a manual close, the recovering service is instantly drowned and re-fails',
    layer: 'serving',
    suspects: ['Manual reset released full queued traffic', 'No rate cap on half-open transitions', 'Backlog drained all at once'],
    checks: ['Compare incoming RPS to the service right after reset', 'Check whether the queue drained in one burst', 'Review who/what triggered the manual close'],
    firstAction: 'Re-open the breaker and drain queued traffic through the fallback path instead of the live service.',
    mitigations: ['Ramp: allowlist probe volume, grow gradually', 'Request shedding/bulkhead caps around the recovering pool', 'Runbooks: manual close must require a ramp plan, never a bare flip'],
    lessonIds: ['breaker-half-open-recovery'],
    sourceIds: ['temporal-activities', 'vllm-mp'],
  },
  {
    id: 'schema-violation-flood',
    symptom: 'A wave of parse/validation errors from model output after a prompt or model change',
    layer: 'tools',
    suspects: ['Model version changed formatting habits', 'Schema tightened without a repair loop', 'Free-text fields where enums were required'],
    checks: ['Bucket violations by field — find the single hot one', 'Check modelVersion attribute in failing traces against deploy time', 'Replay one failure locally with the old model id'],
    firstAction: 'Enable/loosen the repair-and-retry loop for the hot field; keep validation on everything else.',
    mitigations: ['Use constrained decoding/structured-output mode, not prose promises', 'Poka-yoke schemas: enums, required reasons, narrow types', 'Version-pin models and gate schema changes through evals'],
    lessonIds: ['structured-tool-contracts'],
    sourceIds: ['openai-structured-outputs', 'vllm-structured-outputs', 'anthropic-tool-use'],
  },
  {
    id: 'wrong-tool-selected',
    symptom: 'The agent calls a plausible-but-wrong tool; results are technically valid but incorrect',
    layer: 'tools',
    suspects: ['Overlapping tool descriptions', 'Too many tools in one namespace', 'Prompt/context change shifted selection odds'],
    checks: ['Dump tool list + descriptions the model actually saw', 'Ask the model to justify the call in one line — often reveals name collision', 'Diff tool registry vs last good session'],
    firstAction: 'Rename/disambiguate the colliding pair’s descriptions with when-not-to-use lines.',
    mitigations: ['Curate fewer tools per agent; group by workflow', 'Eval tool-selection as its own metric, not just outcomes', 'Router/plan step restricts allowed tools per phase'],
    lessonIds: ['structured-tool-contracts', 'planner-executor-loops'],
    sourceIds: ['anthropic-writing-tools', 'mcp-authoring-tools'],
  },
  {
    id: 'silent-fallback-weak-tier',
    symptom: 'Quality quietly degrades for some traffic; the router says everything is fine',
    layer: 'orchestration',
    suspects: ['Fallback tier serving more than its confidence bar', 'Escalation condition never met (always “good enough”)', 'Fallback marked “success” in metrics'],
    checks: ['Split metrics by tier actually used, not requested', 'Sample served answers to see the weak model’s fingerprints', 'Audit fallback counter vs user-visible quality charts'],
    firstAction: 'Surface fallback rate on the dashboard and set an SLO alert on its share.',
    mitigations: ['Log and label every tier switch with the trigger', 'Escalate on uncertainty signals, not just hard errors', 'Keep weak-tier answers tagged for review pipelines'],
    lessonIds: ['model-router-cascade', 'graceful-degradation'],
    sourceIds: ['routellm', 'anthropic-building-agents'],
  },
  {
    id: 'timeout-quality-collapse',
    symptom: 'Under load, answers arrive on time but truncated, shallow or generic',
    layer: 'serving',
    suspects: ['Deadline hit mid-generation; partial output shipped', 'Queueing ate the model’s time budget', 'Smaller fallback model under pressure'],
    checks: ['Compare TTFT and total latency to the answer-length collapse point', 'Check whether timeouts cut responses vs full length', 'Graph load vs queue depth vs output tokens'],
    firstAction: 'Raise the generation deadline or shed load explicitly — a refusal beats a silently truncated answer.',
    mitigations: ['Backpressure: cap concurrency, reject early when saturated', 'Fallback ladder that admits degradation in its response', 'Separate budgets for retrieval vs generation time'],
    lessonIds: ['graceful-degradation', 'breaker-half-open-recovery'],
    sourceIds: ['vllm-mp', 'pagedattention-paper', 'owasp-llm-top10'],
  },
  {
    id: 'judge-flip-flop',
    symptom: 'The same answer is scored pass then fail on re-run; gate results wobble',
    layer: 'eval',
    suspects: ['Judge model version changed', 'Position/verbosity bias in pairwise compare', 'Rubric wording ambiguous'],
    checks: ['Re-score identical outputs with order swapped — count flips', 'Correlate flip onset with judge model/prompt changes', 'Re-score a human-labeled subset for agreement'],
    firstAction: 'Pin the judge model+prompt version and average over swapped-order runs for the current gate.',
    mitigations: ['Calibrate judges against humans; track agreement', 'Ensembles or majority vote on borderline items', 'Freeze judge config; changes go through their own eval'],
    lessonIds: ['judge-bias-calibration'],
    sourceIds: ['helm', 'tau-bench'],
  },
  {
    id: 'unit-cost-plus40',
    symptom: 'Cost per request up ~40% with stable quality metrics',
    layer: 'cost',
    suspects: ['Silent model/reranker upgrade to a pricier tier', 'Longer outputs (prompt drift) or more tool round-trips', 'Cache discount erosion'],
    checks: ['Decompose: input vs output vs cached tokens per request', 'Trend steps-per-request and output length vs baseline', 'Diff router tier distribution week over week'],
    firstAction: 'Attribute the delta to one of tokens/latency-tiers/loop-length before touching anything.',
    mitigations: ['Route simple intents to cheaper tiers with escalation', 'Budget output length per task type', 'Unit-cost-per-quality metric on the dashboard, not raw spend'],
    lessonIds: ['model-router-cascade', 'prompt-cache-economy'],
    sourceIds: ['routellm', 'anthropic-prompt-caching'],
  },
  {
    id: 'groundless-citations',
    symptom: 'Answers cite documents they were never given — or quote text absent from the source',
    layer: 'model',
    suspects: ['Citation fields filled from prior knowledge', 'Retrieved context dropped before generation', 'Verifier gate missing or set to warn-only'],
    checks: ['Replay a bad case: diff provided-context spans vs cited spans', 'Check citation offsets point into actually-passed documents', 'Confirm the groundedness gate blocks, not flags'],
    firstAction: 'Switch affected flows to server-side citation mode where the API grounds spans itself.',
    mitigations: ['Verifier: every claim must map to a citation span or block', 'Constrain the model to quote-then-answer formats', 'Add citation-integrity rows to the golden suite'],
    lessonIds: ['grounding-citation-contracts', 'rag-hybrid-drift'],
    sourceIds: ['anthropic-citations', 'langextract'],
  },
  {
    id: 'eval-green-users-angry',
    symptom: 'All offline evals pass yet complaints and escalations rise',
    layer: 'eval',
    suspects: ['Golden set stopped matching live query mix', 'Online-only failures (latency, cache, injection) invisible offline', 'Judges grading the wrong property'],
    checks: ['Mine recent complaints into candidate eval cases', 'Re-weight offline set by live intent distribution', 'Check production-only signals: fallback rate, latency, refusals'],
    firstAction: 'Add this week’s real failures to the golden dataset and re-run before shipping more.',
    mitigations: ['Close the loop: every incident → permanent eval case', 'Shadow-eval sampled live traffic with human labels', 'Track trajectory (steps) quality, not only final outcomes'],
    lessonIds: ['eval-regression-gate', 'agentic-eval-outcome-trajectory'],
    sourceIds: ['agentdojo', 'tau-bench', 'helm'],
  },
  {
    id: 'injection-via-fetched-doc',
    symptom: 'Agent follows instructions found inside a fetched page/email/PDF (“ignore previous…”)',
    layer: 'security',
    suspects: ['Untrusted content in the prompt undelimited', 'Plan adapts after reading fetched docs', 'No read-vs-act separation'],
    checks: ['Reproduce with the hostile doc in a sandbox, no real tools attached', 'Grep traces: did tool list or plan change after the read step?', 'Test whether the model repeats the injected text as instructions'],
    firstAction: 'Quarantine the flow: strip/flag fetched content as data, freeze the plan before reads.',
    mitigations: ['Plan-before-read commitment with strict tool budgets', 'Delimit and down-weight untrusted spans; instruct they are data', 'Red-team injection against every content-ingesting path'],
    lessonIds: ['prompt-injection-defense'],
    sourceIds: ['greshake-ipi', 'owasp-llm-top10', 'agentdojo'],
  },
  {
    id: 'exfil-blocked',
    symptom: 'Guardrails fire on attempts to make the agent send secrets/context outbound',
    layer: 'security',
    suspects: ['Injected request to read credentials and POST them out', 'Canary strings appearing in output', 'Egress-capable tool reachable from a read-only flow'],
    checks: ['Inspect the egress allowlist actually granted to that agent run', 'Trace where the canary/secret entered context', 'Verify per-user scopes prevented cross-tenant reads'],
    firstAction: 'Keep the block, snapshot the trace as evidence, and narrow the tool’s egress scope now.',
    mitigations: ['Least-privilege credentials; agents cannot hold what they cannot spend', 'Egress allowlists + output scrubbers for secrets/canaries', 'Break-glass-only for dangerous combos (read-all + send-anywhere)'],
    lessonIds: ['sandbox-least-privilege', 'human-in-loop-break-glass'],
    sourceIds: ['owasp-llm-top10', 'mitre-atlas', 'llmguard'],
  },
];

export const FIRST_MINUTES: string[] = [
  'Bound the blast radius: which flow, tenant and deploy window is affected — freeze further rollout.',
  'Split by layer: one failing trace end-to-end tells you if retrieval, routing, tools or serving moved first.',
  'Compare versions: diff model, prompt, reranker and tool-registry versions against the last known-good deploy.',
  'Check the three silent meters: cache-hit rate, fallback/tier share and output-length trend vs baseline.',
  'Pick reversible mitigation now (fallback, tighter scope, pinned prefix), then root-cause — announce the ETA.',
];

export function triageLayers(): TriageLayer[] {
  return ['orchestration', 'retrieval', 'model', 'tools', 'serving', 'eval', 'security', 'cost'];
}
