// Exemplar lesson: eval-regression-gate — "Eval Regression Gates".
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

function suite(state?: NodeState, sublabel?: string): SceneNode {
  return node('suite', 'cache', 'Golden Suite', 60, 80, 200, 64, {
    sublabel: sublabel ?? '214 pinned cases',
    state,
  });
}

function runner(state?: NodeState, sublabel?: string): SceneNode {
  return node('runner', 'tool', 'Eval Runner', 320, 80, 180, 64, {
    sublabel: sublabel ?? 'nightly',
    state,
  });
}

function assert_(state?: NodeState, sublabel?: string): SceneNode {
  return node('assert', 'tool', 'Deterministic Asserts', 320, 200, 180, 64, {
    sublabel: sublabel ?? 'schema · must-cite',
    state,
  });
}

function judge(state?: NodeState, sublabel?: string): SceneNode {
  return node('judge', 'judge', 'LLM Judge', 320, 320, 180, 64, {
    sublabel: sublabel ?? 'rubric v4',
    state,
  });
}

function gate(state?: NodeState, sublabel?: string): SceneNode {
  return node('gate', 'checkpoint', 'Release Gate', 580, 150, 180, 64, {
    sublabel: sublabel ?? 'pass ≥ 0.92',
    state,
  });
}

function report(state?: NodeState, sublabel?: string): SceneNode {
  return node('report', 'message', 'Run Receipt', 780, 150, 170, 64, { sublabel, state });
}

function miner(state?: NodeState, sublabel?: string): SceneNode {
  return node('miner', 'tool', 'Failure Miner', 60, 200, 200, 64, {
    sublabel: sublabel ?? 'incident → golden case',
    state,
  });
}

function triage(state?: NodeState, sublabel?: string): SceneNode {
  return node('triage', 'tool', 'Slice Triage', 580, 300, 200, 64, {
    sublabel: sublabel ?? 'judge · retrieval · tools',
    state,
  });
}

// ---------- edges ----------

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-suite-run', 'suite', 'runner', 'retrieval', { label: 'batch' }),
    edge('e-run-assert', 'runner', 'assert', 'prompt-flow'),
    edge('e-run-judge', 'runner', 'judge', 'prompt-flow'),
    edge('e-assert-gate', 'assert', 'gate', 'checkpoint'),
    edge('e-judge-gate', 'judge', 'gate', 'checkpoint'),
    edge('e-gate-report', 'gate', 'report', 'prompt-flow'),
    edge('e-miner-suite', 'miner', 'suite', 'checkpoint', { label: 'add case' }),
    edge('e-gate-triage', 'gate', 'triage', 'fallback', { label: 'bisect' }),
    edge('e-triage-run', 'triage', 'runner', 'prompt-flow', { label: 'slice rerun' }),
  ];
}

// ---------- per-step scenes ----------

function s1(): SceneSpec {
  return scene(
    [
      suite('idle'),
      runner('conflict'),
      assert_('idle'),
      judge('idle'),
      gate('idle', 'skipped'),
      report('conflict'),
      miner('idle'),
      triage('idle'),
    ],
    patch(baseEdges(), 'e-gate-report', { state: 'conflict' }),
    [],
    callout(
      40,
      356,
      "A 'small' prompt tweak shipped on Friday.\nRefund-answer groundedness fell 18% — support noticed first.\nThe pipeline has no eval gate at all.",
      'error',
    ),
  );
}

function s2(): SceneSpec {
  return scene(
    [suite('idle'), runner('idle'), assert_('idle'), judge('idle'), gate('idle', 'not wired'), report('idle'), miner('idle'), triage('idle')],
    [],
    [],
    callout(
      40,
      356,
      'Eyeballing five chats is not a gate.\nNo fixed dataset, no rubric, no stored record.\nRegressions hide until customers find them.',
      'warn',
    ),
  );
}

function s3(): SceneSpec {
  return scene(
    [suite('active'), runner('active'), assert_('active'), judge('active'), gate('idle'), report('idle'), miner('idle'), triage('idle')],
    patchMany(baseEdges(), {
      'e-suite-run': { state: 'active' },
      'e-run-assert': { state: 'active' },
      'e-run-judge': { state: 'active' },
    }),
    [tok('t-batch', 'case batch', 300, 110, 'read', 'moving')],
    callout(
      40,
      356,
      'Golden suite: pinned cases with expected fields.\nDeterministic asserts (schema · must-cite) + a rubric-graded judge.\nSame seed, same dataset, every run.',
      'info',
    ),
  );
}

function s4(): SceneSpec {
  return scene(
    [suite('hit'), runner('hit'), assert_('hit'), judge('hit'), gate('active', 'pass ≥ 0.92 · block on critical'), report('idle'), miner('idle'), triage('idle')],
    patchMany(baseEdges(), {
      'e-assert-gate': { state: 'active' },
      'e-judge-gate': { state: 'active' },
    }),
    [tok('t-scores', 'scores', 530, 180, 'write', 'moving')],
    callout(
      40,
      356,
      'The gate is code: pass-rate floor, zero critical regressions\nper slice, and a cost-per-case ceiling in one config.\nBelow any line, the deploy is simply denied.',
      'ok',
    ),
  );
}

function s5(): SceneSpec {
  return scene(
    [
      suite('mutated', 'golden-v4 · 215 cases · hashed'),
      runner('active'),
      assert_('idle'),
      judge('idle'),
      gate('idle'),
      report('idle'),
      miner('active', 'INC-1407 → case #33'),
      triage('idle'),
    ],
    patchMany(baseEdges(), {
      'e-miner-suite': { state: 'active' },
      'e-suite-run': { state: 'active' },
    }),
    [tok('t-mine', 'incident #1407', 165, 176, 'write', 'moving')],
    callout(
      40,
      356,
      'Every closed production incident becomes a curated golden case.\nRefund-warranty landed as case #33; dataset promoted to v4 (215 cases).\nThe hash pins inputs, expected spans, and slices together.',
      'info',
    ),
  );
}

function s6(): SceneSpec {
  return scene(
    [suite('hit'), runner('active', 'run-level retries ×2'), assert_('conflict', '2 flaky quarantined'), judge('hit'), gate('idle'), report('idle'), miner('idle'), triage('idle')],
    patchMany(baseEdges(), {
      'e-suite-run': { state: 'active' },
      'e-run-assert': { state: 'active' },
      'e-run-judge': { state: 'active' },
    }),
    [tok('t-retry', 'rerun r2', 415, 275, 'flush', 'waiting')],
    callout(
      40,
      356,
      'Two cases flip pass/fail run to run — flakiness poisons the signal.\nRetries live at run level; past a 5% flake rate a case is quarantined.\nQuarantined cases never block a release, and never hide.',
      'warn',
    ),
  );
}

function s7(): SceneSpec {
  return scene(
    [suite('hit'), runner('active', '5 runs per case'), assert_('hit'), judge('active', 'pass@1 vs pass^5'), gate('idle', 'evaluating'), report('idle'), miner('idle'), triage('idle')],
    patchMany(baseEdges(), {
      'e-run-judge': { state: 'active' },
      'e-judge-gate': { state: 'active' },
    }),
    [tok('t-passk', 'pass^5', 505, 350, 'query', 'moving')],
    callout(
      40,
      356,
      'Each case runs five times; the gate reports pass^k, not just pass@1.\nA 0.91 pass@1 can hide a 0.79 pass^5 — reliability is the product.\nτ-bench made pass^k the standard lens on agent runs.',
      'info',
    ),
  );
}

function s8(): SceneSpec {
  return scene(
    [
      suite('hit'),
      runner('hit'),
      assert_('hit'),
      judge('hit'),
      gate('active', 'cost/case ≤ $0.003'),
      report('active', '$0.0041/case · +40%'),
      miner('idle'),
      triage('idle'),
    ],
    patchMany(baseEdges(), {
      'e-gate-report': { state: 'active' },
      'e-assert-gate': { state: 'active' },
    }),
    [tok('t-cost', 'usage', 765, 182, 'read', 'done')],
    callout(
      40,
      356,
      'The same runs price themselves: cost-per-case sits beside quality.\n+40% cost per case at equal quality is itself a fail signal.\nHELM tracks efficiency alongside accuracy for exactly this reason.',
      'warn',
    ),
  );
}

function s9(): SceneSpec {
  return scene(
    [
      suite('hit'),
      runner('hit'),
      assert_('hit', '44/48 · 2 critical'),
      judge('hit', '0.881 < 0.92'),
      gate('conflict', 'BLOCKED'),
      report('conflict', 'receipt stored'),
      miner('idle'),
      triage('idle'),
    ],
    patchMany(baseEdges(), {
      'e-assert-gate': { state: 'active' },
      'e-judge-gate': { state: 'active' },
      'e-gate-report': { state: 'conflict' },
    }),
    [tok('t-deny', 'deny', 700, 182, 'flush', 'blocked')],
    callout(
      40,
      356,
      'Candidate v2 passes 44/48 in the refund slice but fails 2 critical\nregressions (refund-warranty, partial-refund combo). Gate: BLOCKED.\nThe candidate stays in staging; the receipt explains why.',
      'error',
    ),
  );
}

function s10(): SceneSpec {
  return scene(
    [
      suite('mutated', 'golden-v5 · #33 pinned'),
      runner('active', 'slice rerun'),
      assert_('hit'),
      judge('idle'),
      gate('hit', 'rerun: released'),
      report('active'),
      miner('active', 'postmortem → #33'),
      triage('active', 'retrieval: v1.9 → v2.3'),
    ],
    patchMany(baseEdges(), {
      'e-gate-triage': { state: 'active' },
      'e-triage-run': { state: 'active' },
      'e-miner-suite': { state: 'active' },
      'e-gate-report': { state: 'active' },
    }),
    [tok('t-bisect', 'bisect', 665, 282, 'tool-req', 'moving')],
    callout(
      40,
      356,
      'Triage bisects the regression: judge scores stable, retrieval swapped\nin a retired policy doc; the tool layer ran clean. Fix ships, and the\nincident stays pinned forever as golden case #33.',
      'ok',
    ),
  );
}

function s11(): SceneSpec {
  return scene(
    [
      suite('hit'),
      runner('hit'),
      assert_('hit'),
      judge('hit'),
      gate('hit', 'released'),
      report('hit', 'rr-20261230 · sealed'),
      miner('idle'),
      triage('idle'),
    ],
    patchMany(baseEdges(), {
      'e-gate-report': { state: 'active' },
      'e-assert-gate': { state: 'active' },
      'e-judge-gate': { state: 'active' },
    }),
    [tok('t-seal', 'receipt sealed', 770, 132, 'write', 'done')],
    callout(
      40,
      356,
      'The release receipt is an artifact: candidate/baseline versions,\ndataset hash, seed, runs per case, pass^k, slice deltas, cost.\nNobody re-argues the run — the receipt is the evidence.',
      'ok',
    ),
  );
}

function s12(): SceneSpec {
  return scene(
    [
      suite('hit', 'golden-v5 · hashed'),
      runner('hit'),
      assert_('hit', 'flaky quarantined'),
      judge('hit', 'pass^5 reported'),
      gate('hit', 'released'),
      report('hit'),
      miner('active', 'next incident → case'),
      triage('idle'),
    ],
    patchMany(baseEdges(), {
      'e-gate-report': { state: 'active' },
      'e-miner-suite': { state: 'dashed' },
    }),
    [],
    callout(
      40,
      356,
      'Rule: no deploy without the versioned suite passing pass^k,\nzero critical regressions, flaky quarantined, cost within ceiling,\nand a stored receipt nobody can rewrite.',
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
    id: 'er-01',
    beat: 'problem',
    label: 'The Friday tweak',
    description:
      "A 'small' prompt tweak shipped on Friday and refund-answer groundedness fell 18%. Nobody on the team noticed until support did — the pipeline has no eval gate.",
    codeRef: { snippetId: 'gate-yaml', highlightLines: [1, 2, 3, 4] },
    metrics: { tokensIn: 900, estCostUsd: 0.008, latencyMs: 600 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Prompt edits shift behavior on every provider update — regressions are silent without a suite, and HELM-style runs are the only way to see them.',
        sourceId: 'helm',
      },
    ],
  },
  {
    id: 'er-02',
    beat: 'problem',
    label: 'Eyeballing is not a gate',
    description:
      'Ad-hoc spot checks have no fixed dataset, no rubric, and no record. Five manually read chats cannot catch a regression, and nothing is reproducible afterwards.',
    codeRef: { snippetId: 'gate-yaml', highlightLines: [5, 6, 7] },
    metrics: { tokensIn: 400, estCostUsd: 0.002 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Standardized eval harnesses (fixed tasks, fixed prompts) are what turn a pile of manual spot checks into a reproducible run on any model, hosted or self-hosted.',
        sourceId: 'lmeval-harness',
      },
    ],
  },
  {
    id: 'er-03',
    beat: 'technique',
    label: 'Suite + asserts + judge',
    description:
      'A golden suite of pinned cases runs through deterministic asserts (JSON schema, must-cite) and a rubric-graded LLM judge. Same seed and dataset every night, so deltas mean something.',
    codeRef: { snippetId: 'gate-yaml', highlightLines: [11, 12, 13, 14, 15, 16, 17] },
    metrics: { toolCalls: 1, tokensIn: 5200, estCostUsd: 0.014 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'A fixed harness pins task configs and prompts so runs on hosted APIs differ only by the candidate artifact under test.',
        sourceId: 'lmeval-harness',
      },
    ],
  },
  {
    id: 'er-04',
    beat: 'technique',
    label: 'The gate is code',
    description:
      'Gate math lives in one config: pass-rate floor ≥ 0.92, zero critical regressions per slice, and a cost-per-case ceiling. Below any line the deploy is denied — mechanically, not by opinion.',
    codeRef: { snippetId: 'gate-yaml', highlightLines: [28, 29, 30, 31] },
    metrics: { toolCalls: 2, estCostUsd: 0.031, latencyMs: 2400000 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Run the gate as a durable workflow activity: retries with backoff, and every run stores its evidence and receipt.',
        sourceId: 'temporal-activities',
      },
    ],
  },
  {
    id: 'er-05',
    beat: 'technique',
    label: 'Version the suite, mine failures',
    description:
      'The golden set is versioned: dataset tag, hash over inputs + expected spans, and slices. Every closed production incident is curated into a new golden case — the refund-warranty failure became case #33 and the dataset hash moved to v4.',
    codeRef: { snippetId: 'gate-yaml', highlightLines: [2, 3, 4, 8, 9, 10] },
    metrics: { toolCalls: 1, tokensIn: 600, estCostUsd: 0.004, latencyMs: 900 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'SWE-bench-style benchmarks version each instance and the harness around it — a frozen, hash-pinned task set is what makes the regression claim checkable.',
        sourceId: 'swebench',
      },
      {
        runtime: 'agent-runtime',
        summary:
          'Graph runtimes checkpoint suite state, so a mined case is appended and the next nightly consumes the new hash.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'er-06',
    beat: 'insight',
    label: 'Quarantine the flaky',
    description:
      'Two cases flip results run to run. Retries happen at run level (never per-assert), and a case above the 5% flake-rate ceiling is quarantined: it stops blocking releases, but it stays on the board until it is rewritten.',
    codeRef: { snippetId: 'trace-eval', highlightLines: [7] },
    metrics: { retries: 6, toolCalls: 2, estCostUsd: 0.012, latencyMs: 1400 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Run-level retry policies (attempts, backoff, exclusion rules) are workflow concerns — the assert itself stays deterministic and the flaky case is parked, not deleted.',
        sourceId: 'temporal-activities',
      },
    ],
  },
  {
    id: 'er-07',
    beat: 'insight',
    label: 'pass^k, not just pass@1',
    description:
      'Every case runs five times and the gate reports pass^k: a case only counts if all five runs pass. A 0.91 pass@1 can hide a 0.79 pass^5 — for agents users hit the same task repeatedly, so reliability is the product.',
    codeRef: { snippetId: 'gate-yaml', highlightLines: [21, 22, 23] },
    metrics: { toolCalls: 5, tokensIn: 26000, estCostUsd: 0.155, latencyMs: 41000 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'τ-bench introduces pass^k — k independent trials of the same case — precisely because single-shot pass rates overstate agent reliability.',
        sourceId: 'tau-bench',
      },
      {
        runtime: 'agent-runtime',
        summary:
          'On agent runtimes the same prompt can steer tool order per sample; pass^k over repeated runs is what surfaces that variance.',
        sourceId: 'tau-bench',
      },
    ],
  },
  {
    id: 'er-08',
    beat: 'insight',
    label: 'Unit-cost canary',
    description:
      'Quality is not the only gate line. The runs already pay for themselves in telemetry: cost per case rose to $0.0041 against a $0.0029 baseline — +40% per case is treated as a fail signal even when scores hold.',
    codeRef: { snippetId: 'trace-eval', highlightLines: [9] },
    metrics: { estCostUsd: 0.023, latencyMs: 900 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'HELM evaluates efficiency (compute and monetary cost) alongside accuracy, so a cost spike on unchanged quality is a regression in its own right.',
        sourceId: 'helm',
      },
    ],
  },
  {
    id: 'er-09',
    beat: 'case',
    label: 'Deploy blocked',
    description:
      'Candidate v2 passes 44/48 asserts in the refund slice but carries 2 critical regressions (refund-warranty quoting a retired doc, and a partial-refund combo). Pass rate 0.881 against the 0.92 floor: the gate blocks and the receipt stores the reasons.',
    codeRef: { snippetId: 'trace-eval', highlightLines: [3, 4, 5, 11] },
    metrics: { toolCalls: 1, tokensIn: 5200, estCostUsd: 0.031 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'The blocked verdict is a workflow outcome, not a chat message: retries, artifacts, and decision fields persist with the run.',
        sourceId: 'temporal-activities',
      },
    ],
  },
  {
    id: 'er-10',
    beat: 'case',
    label: 'Slice-level triage',
    description:
      'The regression is localized, not guessed: bisect each layer of the slice — rerun with the old judge model (stable), swap retrieval (found: a retired v1.9 policy doc entered top-k), rerun tools (clean). The fix ships, and the incident postmortem is pinned forever as golden case #33.',
    codeRef: { snippetId: 'trace-eval', highlightLines: [10, 12] },
    metrics: { toolCalls: 3, tokensIn: 1200, estCostUsd: 0.011, latencyMs: 2600 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'τ-bench-style slice scoring (per-domain pass^k) is what lets a regression be bisected to judge vs retrieval vs tools instead of a single blended number.',
        sourceId: 'tau-bench',
      },
      {
        runtime: 'agent-runtime',
        summary:
          'Check-pointed graph state makes slice bisect replayable: each rerun pins the layer that was swapped.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'er-11',
    beat: 'recap',
    label: 'Release receipt artifact',
    description:
      'Every release carries a receipt: candidate/baseline versions, dataset hash, seed, runs per case, pass@1 vs pass^k, slice deltas, and cost-per-case. It is an immutable artifact the next argument can cite.',
    codeRef: { snippetId: 'release-receipt', highlightLines: [1, 2, 3, 4, 5, 6, 7] },
    metrics: { cacheHits: 1, estCostUsd: 0.002, latencyMs: 150 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Eval harnesses log the full run config (model revision, task version, seed) so a self-hosted receipt is re-runnable byte-for-byte.',
        sourceId: 'lmeval-harness',
      },
    ],
  },
  {
    id: 'er-12',
    beat: 'recap',
    label: 'Eval decision rule',
    description:
      'The checklist: no deploy without the versioned suite passing pass^k, zero critical regressions per slice, flaky cases quarantined, cost-per-case inside its ceiling, and a stored receipt nobody can rewrite.',
    codeRef: { snippetId: 'gate-yaml', highlightLines: [32, 33, 34] },
    metrics: {},
  },
];

// ---------- snippets ----------

const snippets: Lesson['snippets'] = {
  'gate-yaml': {
    lang: 'yaml',
    title: 'Eval gate config',
    code: `suite:
  golden_cases: 215
  dataset_tag: golden-v4
  dataset_hash: sha256:7d2a19f4
  pinned_inputs: true
  slices: [refund, billing, search]
mining:
  on_closed_incident: add_golden_case
  curate: human_review
  bump_dataset: minor
runner:
  schedule: nightly
  models: [candidate, baseline]
  seed: 1729
asserts:
  - json_schema: answer.v2
  - must_cite: retrieved_chunks
flaky:
  retries: run_level_only
  quarantine_flake_ceiling: 0.05
reliability:
  runs_per_case: 5
  report: [pass_at_1, pass_hat_k]
judge:
  rubric: groundedness.v4
  scale: [0, 1]
  pin_model_version: true
gate:
  min_pass_rate: 0.92
  block_on: [critical_regression, cost_per_case_spike, unquarantined_flake]
  cost_per_case_ceiling_usd: 0.003
report:
  receipt:
    fields: [versions, dataset_hash, seed, runs_per_case, pass_k, slice_deltas, cost]`,
  },
  'trace-eval': {
    lang: 'text',
    title: 'Redacted eval run log (candidate v2)',
    code: `:: run 2026-12-30T02:14Z · candidate=prompt-v2 · baseline=prompt-v1
:: dataset golden-v4 · sha256:7d2a19f4 · seed 1729
:: asserts (refund slice): 44/48 pass · 4 fail · 2 CRITICAL
:: CRITICAL case#12 refund-warranty: cited retired v1.9 "14 days" policy
:: CRITICAL case#33 (mined from incident INC-1407): partial-refund combo
:: judge (groundedness rubric v4): 0.881 · baseline 0.924
:: flaky quarantine: cases #77/#198 flake 9% > 5% ceiling → parked
:: pass^5: 0.79 · two cases passed 4 of 5 runs → reliability flag
:: cost/case $0.0041 · baseline $0.0029 → +40% SPIKE
:: triage bisect: judge model stable · retrieval swapped v1.9→v2.3 doc fix
:: gate: BLOCKED · pass_rate 0.881 < 0.92 · slice refund CRITICAL
✓ receipt stored · 38 min · candidate stays in staging`,
  },
  'release-receipt': {
    lang: 'text',
    title: 'Release receipt artifact (post-fix run)',
    code: `release_receipt: rr-20261231-02
candidate: prompt-v3 · baseline: prompt-v1
dataset: golden-v5 · sha256:c41e88b0 (case #33 pinned from INC-1407)
seed: 1729 · runs_per_case: 5
pass_at_1: 0.934 · pass_hat_5: 0.901
slice_delta: refund +0.011 · billing 0.000 · search +0.002
flaky_quarantine: [#77 in rework]
cost_per_case_usd: 0.0029 (delta vs baseline: 0.0%)
decision: RELEASE_APPROVED`,
  },
};

// ---------- lesson export ----------

export const lesson: Lesson = {
  id: 'eval-regression-gate',
  title: 'Eval Regression Gates',
  minutes: 11,
  difficulty: 'intermediate',
  blurb:
    'Golden datasets, deterministic asserts, rubric-graded judges — and the gate that blocks deploys.',
  prereqs: ['judge-bias-calibration'],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [
    source('helm'),
    source('swebench'),
    source('tau-bench'),
    source('lmeval-harness'),
    source('langgraph-memory'),
    source('temporal-activities'),
  ],
  checkpointQuestion: {
    prompt:
      'The nightly eval shows pass rate 0.881 against a 0.92 floor, driven by a critical regression in the refund slice. The deploy is…',
    options: [
      'Approved — the average is close to the floor',
      'Approved — the baseline run will catch up later',
      'Blocked until the candidate fixes the refund-slice regression',
      'Approved with a monitoring alert on the refund slice',
    ],
    correctIndex: 2,
    explanation:
      'A gate is a hard precondition, not an advisory signal: pass-rate floors and critical-regression blocks exist precisely to stop "close enough" deploys.',
  },
};
