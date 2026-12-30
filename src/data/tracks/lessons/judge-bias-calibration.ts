// Lesson: judge-bias-calibration — "LLM Judges: Position Bias & Calibration".
// Deterministic scene builder (§4.3): pure function of stepIndex.

import { cell, edge, node, patch, patchMany, scene, callout, tok } from '../../scenes/common';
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

function pair(cells: SceneCell[], sublabel: string, state?: NodeState): SceneNode {
  return node('pair', 'message', 'Candidate Pair A/B', 24, 24, 180, 240, {
    sublabel,
    state,
    cells,
  });
}

function panel(sublabel: string, state: NodeState | undefined, cells: SceneCell[]): SceneNode {
  return node('panel', 'judge', 'Judge J1', 260, 24, 220, 120, { sublabel, state, cells });
}

function replay(sublabel: string, state?: NodeState): SceneNode {
  return node('replay', 'router', 'Swap Runner', 260, 168, 220, 96, { sublabel, state });
}

function audit(sublabel: string, state: NodeState | undefined, cells: SceneCell[]): SceneNode {
  return node('audit', 'checkpoint', 'Human Audit · 120', 540, 24, 180, 120, { sublabel, state, cells });
}

function gate(sublabel: string, state?: NodeState): SceneNode {
  return node('gate', 'tool', 'Release Gate', 760, 24, 160, 120, { sublabel, state });
}

function verlog(sublabel: string, state: NodeState | undefined, cells: SceneCell[]): SceneNode {
  return node('verlog', 'cache', 'Verdict Log', 760, 168, 160, 96, { sublabel, state, cells });
}

// ---------- cells ----------

const c = (key: string, val: string, state?: NodeState): SceneCell => cell(key, val, state);

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-pair-panel', 'pair', 'panel', 'prompt-flow', { label: 'score A/B' }),
    edge('e-panel-replay', 'panel', 'replay', 'fallback', { label: 'flip order' }),
    edge('e-audit-panel', 'audit', 'panel', 'citation', { label: 'calibrate' }),
    edge('e-panel-gate', 'panel', 'gate', 'prompt-flow', { label: 'verdict' }),
    edge('e-panel-verlog', 'panel', 'verlog', 'checkpoint', { label: 'append' }),
  ];
}

// ---------- per-step scenes ----------

function s1(): SceneSpec {
  const nodes = [
    pair(
      [c('a', 'A: 140 tok · cites order §3'), c('b', 'B: 520 tok · confident tone'), c('h', 'B cites SKU-99 ??', 'idle')],
      'audit case #211',
      'active',
    ),
    panel('judge-beta · prompt v3.2 · temp 0', 'active', [c('v', 'B wins +4.8', 'active'), c('why', 'length? confidence?')]),
    replay('not used yet', 'idle'),
    audit('120 human-labeled pairs', 'idle', [c('ag', 'agreement: never measured')]),
    gate('ingesting panel scores', 'idle'),
    verlog('run log', 'idle', [c('r1', 'r1: B +4.8')]),
  ];
  const edges = patch(baseEdges(), 'e-pair-panel', { state: 'active' });
  return scene(
    nodes,
    edges,
    [tok('t-score', 'pairwise score', 212, 76, 'query', 'moving')],
    callout(
      40,
      356,
      'The preference panel says B beats A by +4.8.\nB is 3.7× longer, confident — and invents SKU-99.\nOne judge, one order, no rubric: the score is an opinion.',
      'warn',
    ),
  );
}

function s2(): SceneSpec {
  const nodes = [
    pair(
      [c('a', 'A: 140 tok · cites order §3'), c('b', 'B: 520 tok · confident tone'), c('f', 'flipped slot → B leads less', 'conflict')],
      'same content · swap order',
      'active',
    ),
    panel('prompt v3.2 · temp 0', 'conflict', [c('v1', 'A|B: B +4.8', 'conflict'), c('v2', 'B|A: B +2.1')]),
    replay('re-score A|B vs B|A', 'active'),
    audit('120 human-labeled pairs', 'idle', [c('ag', 'humans picked A on #211', 'conflict')]),
    gate('idle', 'idle'),
    verlog('run log', 'idle', [c('r1', 'r1: B +4.8'), c('r2', 'r2: B +2.1')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-pair-panel': { state: 'active' },
    'e-panel-replay': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-flip', 'A ↔ B', 500, 120, 'flush', 'moving')],
    callout(
      40,
      356,
      'Flip the slots and B’s margin collapses +4.8 → +2.1; some pairs invert.\nPosition — not content — moved the score, and length + confidence did the rest.\nOutcome-only judging just flattered a hallucinating answer.',
      'error',
    ),
  );
}

function s3(): SceneSpec {
  const nodes = [
    pair(
      [c('a', 'A: 140 tok · cites order §3'), c('b', 'B: 520 tok · SKU-99??'), c('v', 'slot-invariant view')],
      'both orders scored',
      'active',
    ),
    panel('swap + average pass', 'mutated', [c('r1', 'A|B → B +3.9'), c('r2', 'B|A → A +2.6'), c('agg', 'flip disagreement → TIE', 'active')]),
    replay('orders: [A_first, B_first]', 'active'),
    audit('ties queue for humans', 'idle', [c('ag', 'tie rate: 22%')]),
    gate('no verdict — tie', 'idle'),
    verlog('run log', 'idle', [c('r1', 'r1: B +4.8'), c('r2', 'r2: B +2.1'), c('tie', 'tie #211 logged')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-pair-panel': { state: 'active' },
    'e-panel-replay': { state: 'active' },
    'e-panel-gate': { state: 'dashed' },
    'e-panel-verlog': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-avg', 'avg(R1, R2)', 500, 214, 'flush', 'moving')],
    callout(
      40,
      356,
      'Technique 1 — swap-and-average: score both orderings, average the margins.\nAny flip in preference means position won → emit a TIE, not a verdict.\nA tie that reaches a human is cheaper than a biased score that ships.',
      'info',
    ),
  );
}

function s4(): SceneSpec {
  const nodes = [
    pair(
      [c('t', 'truncate ≤ 220 tok', 'locked'), c('f', 'format normalized', 'locked'), c('h', 'SKU-99 stays ✘', 'conflict')],
      'length-controlled',
      'active',
    ),
    panel('rubric v2 · anchored criteria', 'mutated', [
      c('k1', 'grounding 0–2 · anchors incl. “invented entity = 0”'),
      c('k2', 'policy_adherence 0–2'),
      c('k3', 'resolution 0–2 · few-shots from audit'),
    ]),
    replay('orders: [A_first, B_first]', 'idle'),
    audit('labeled anchors → few-shot', 'active', [c('fs', '2 examples / criterion'), c('ag', 'agreement: pending re-measure')]),
    gate('idle', 'idle'),
    verlog('run log', 'idle', [c('tie', 'tie #211'), c('r3', 'rubric rescoring queued')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-audit-panel': { state: 'active' },
    'e-pair-panel': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-rubric', 'anchors + examples', 540, 84, 'read', 'moving')],
    callout(
      40,
      356,
      'Technique 2 — rubric anchoring: explicit 0–2 criteria with written anchors,\nplus few-shot examples from the human audit set, and equalized answer length.\nGrounding is scored separately from fluency, so confidence can’t buy points.',
      'info',
    ),
  );
}

function s5(): SceneSpec {
  const nodes = [
    pair(
      [c('a', 'A: 140 tok · cites order §3'), c('b', 'B: 520 tok · SKU-99??'), c('v', 'unchanged input')],
      'length-controlled',
      'idle',
    ),
    panel('schema-constrained verdict', 'mutated', [
      c('sc', 'score: 1.4 / 5 (B)'),
      c('rs', 'reasons[3]: invented SKU · policy missed'),
      c('ev', 'evidence: order-A-2291 §3 span'),
    ]),
    replay('orders pinned · temp 0', 'idle'),
    audit('rubric anchors supplied', 'idle', [c('ag', 'agreement: measuring…')]),
    gate('consuming structured verdicts', 'active'),
    verlog('structured store', 'mutated', [c('j', '{score, reasons[], evidence} ✓ json_schema')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-pair-panel': { state: 'active' },
    'e-panel-gate': { state: 'active' },
    'e-panel-verlog': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-json', 'verdict.json', 716, 80, 'write', 'moving')],
    callout(
      40,
      356,
      'Technique 3 — force a structured verdict: {score, reasons[], evidence[]} under a\nstrict output schema. Prose verdicts hide bias; fields make it auditable.\nEvidence spans can be machine-checked against the documents.',
      'ok',
    ),
  );
}

function s6(): SceneSpec {
  const nodes = [
    pair([c('a', 'A: 140 tok'), c('b', 'B: 520 tok'), c('h', 'hallucinated SKU')], 'audit replay ×120', 'active'),
    panel('rubric v2 · schema · temp 0', 'hit', [c('pre', 'agreement was 78%'), c('post', '88% vs human labels', 'active')]),
    replay('swap-avg always on', 'idle'),
    audit('replayed 120 / 120', 'active', [c('pre', 'bare pairwise: 78%'), c('post', 'rubric+swap+schema: 88%'), c('tgt', 'target ≥ 85% → PASS')]),
    gate('88% agreement → trust budget raised', 'active'),
    verlog('run log', 'idle', [c('drift', 'audit report stored')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-audit-panel': { state: 'active' },
    'e-panel-gate': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-agree', 'agreement 78 → 88', 500, 56, 'read', 'done')],
    callout(
      40,
      356,
      'Insight — a judge is only a hypothesis until it is calibrated:\nreplay the human audit set and measure agreement (78% → 88% after rubric).\nA judge you never calibrated against humans is grading itself.',
      'ok',
    ),
  );
}

function s7(): SceneSpec {
  const nodes = [
    pair([c('a', 'A: 140 tok'), c('b', 'B: 520 tok'), c('n', 'inputs byte-identical', 'locked')], 'same audit set', 'idle'),
    panel('judge-beta v3 ROLLED OUT — silently', 'conflict', [c('mu', 'mean score −3.1 vs pinned'), c('pin', 'no version stamp!', 'conflict')]),
    replay('rerun for drift diff', 'active'),
    audit('drift audit re-launched', 'active', [c('ag', 'rerun 120 vs v3.2 baseline')]),
    gate('hold: scores not comparable', 'conflict'),
    verlog('pins: model + prompt + rubric', 'mutated', [c('p', 'model=2026-11-30 · prompt v3.2')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-panel-gate': { state: 'conflict' },
    'e-audit-panel': { state: 'active' },
    'e-panel-verlog': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-rerun', 'drift rerun', 610, 156, 'flush', 'waiting')],
    callout(
      40,
      356,
      'Insight — the judge’s model + prompt VERSION is part of the metric:\nthe provider promoted judge-beta; identical answers now score −3.1.\nPin every version, and re-run the drift audit whenever any of them swap.',
      'error',
    ),
  );
}

function s8(): SceneSpec {
  const nodes = [
    pair([c('a', 'A: 140 tok'), c('b', 'B: 520 tok'), c('g', 'release candidate #77')], 'CI eval pair', 'idle'),
    panel('calibrated · agreement 88%', 'hit', [c('v', 'regression flags → gate'), c('t', 'tie #211 → review')]),
    replay('swap-avg on every gate run', 'idle'),
    audit('critical failures → human queue', 'hit', [c('q', 'ties + drops → reviewer')]),
    gate('flags regression v4.2 vs v4.1', 'active'),
    verlog('structured verdicts feed gate', 'idle', [c('j', 'score+reasons+evidence')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-panel-gate': { state: 'active' },
    'e-audit-panel': { state: 'dashed' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-esc', 'tie → human review', 500, 320, 'query', 'blocked')],
    callout(
      40,
      356,
      'Case — the deploy gate consumes the calibrated judge: score drops flag regressions,\nbut ties and critical failures escalate to human reviewers (the eval-gate story).\nAutomated judgment, human accountability for the decisions that can’t be undone.',
      'info',
    ),
  );
}

function s9(): SceneSpec {
  const nodes = [
    pair([c('a', 'A: 140 tok'), c('b', 'B: 520 tok'), c('n', 'input identical ×3')], 'self-consistency replay', 'active'),
    panel('panel v4: J1 · J2 · J3 (temp 0)', 'mutated', [
      c('j1', 'J1: A +8.2'),
      c('j2', 'J2: A +8.0'),
      c('j3', 'J3: B +9.1 ← outlier', 'conflict'),
    ]),
    replay('majority vote · outlier flag', 'active'),
    audit('J3 unpinned prompt v3.1', 'conflict', [c('ag', 'drift: 2× tie-rate vs audit')]),
    gate('majority holds → A scores', 'active'),
    verlog('outlier quarantined', 'mutated', [c('q', 'J3 verdict flagged, not counted')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-panel-gate': { state: 'active' },
    'e-audit-panel': { state: 'conflict' },
    'e-panel-replay': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-vote', '3 × verdict', 500, 96, 'write', 'moving')],
    callout(
      40,
      356,
      'Case — a 3-judge self-consistency vote caught a single-judge anomaly:\nJ3 had drifted to an unpinned prompt; majority + outlier flag contained it.\nLike harness-side consistency scoring, one vote is a sample, not a signal.',
      'ok',
    ),
  );
}

function s10(): SceneSpec {
  const nodes = [
    pair([c('a', 'A: grounded'), c('b', 'B: fluent-but-wrong'), c('s', 'stable inputs')], 'calibration loop', 'idle'),
    panel('rubric v2 · schema · pinned v3.2', 'hit', [c('v', 'swap-avg + majority vote'), c('a', 'agreement 88% ≥ target')]),
    replay('always on · both orders', 'idle'),
    audit('periodic replay scheduled', 'hit', [c('ag', '78 → 88 · held after v3 drift audit')]),
    gate('trust budget tied to agreement', 'hit'),
    verlog('provenance: pins logged per verdict', 'idle', [c('p', 'model+prompt+rubric stamped')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-pair-panel': { state: 'active' },
    'e-audit-panel': { state: 'active' },
    'e-panel-gate': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-loop', 'labels → rubric → re-audit', 540, 240, 'read', 'moving')],
    callout(
      40,
      356,
      'Recap — the calibration loop: human labels → anchored rubric → swap-and-average →\nstructured verdicts → measured agreement → pinned versions → periodic drift re-audit.\nDo: rubric anchors, tie on flip, majority vote. Don’t: trust prose verdicts or live model tags.',
      'ok',
    ),
  );
}

function s11(): SceneSpec {
  const nodes = [
    pair([c('a', 'A'), c('b', 'B'), c('n', 'identical prompts')], 'steady state', 'idle'),
    panel('pinned · temp 0 · rubric v2', 'idle', [c('v', 'scores comparable across runs', 'hit')]),
    replay('both orders every run', 'idle'),
    audit('budget owner: eval lead', 'idle', [c('ag', 'next replay: scheduled cadence')]),
    gate('/pairwise ×3 judges ≈ 7× a naive pass', 'idle'),
    verlog('prefix cache: rubric + few-shots', 'hit', [c('p', 'cached: static rubric block'), c('np', 'NOT cached: final verdicts', 'locked')]),
  ];
  const edges = patchMany(baseEdges(), {
    'e-panel-verlog': { state: 'dashed' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-cheap', 'cached prefix read', 700, 214, 'read', 'done')],
    callout(
      40,
      356,
      'Cost note — swap-and-average ×3 judges ≈ 7× a naive single pass: budget judges like infra.\nPrompt-caching the rubric + few-shot block absorbs most of it — that saves −$0.007 per re-score.\nBut never cache the verdict itself: versioned re-scoring must stay re-runnable.',
      'warn',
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
    id: 'jbc-01',
    beat: 'problem',
    label: 'The panel loves B',
    description:
      'A pairwise LLM-judge panel scores candidate B +4.8 over A. B is 3.7× longer, written in a confident tone, and cites an SKU that does not exist. One judge, one ordering, no rubric.',
    codeRef: { snippetId: 'judge-log', highlightLines: [1, 2] },
    metrics: { toolCalls: 1, tokensIn: 960, estCostUsd: 0.018, latencyMs: 1200 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'HELM-style standardized evaluation treats protocol details (scorer, prompts, scenarios) as part of the measurement — a bare single-pairwise score from a hosted judge is not a reproducible metric.',
        sourceId: 'helm',
      },
    ],
  },
  {
    id: 'jbc-02',
    beat: 'problem',
    label: 'Position + verbosity bias',
    description:
      'Re-running the same pair with the answer slots flipped shrinks B’s lead (+4.8 → +2.1) and inverts other pairs. The judge rewards position, length, and confidence — not grounding.',
    codeRef: { snippetId: 'judge-log', highlightLines: [3, 4] },
    metrics: { toolCalls: 1, retries: 1, tokensIn: 960, estCostUsd: 0.016 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Provider-side context-engineering guidance: judge prompt quality dominates judge behavior — explicit criteria and clean input formatting reduce scoring noise on hosted APIs.',
        sourceId: 'anthropic-context-engineering',
      },
    ],
  },
  {
    id: 'jbc-03',
    beat: 'technique',
    label: 'Swap-and-average',
    description:
      'Score both orderings and average the margins; any flip between runs means position drove the result, so emit a tie. Ties route to the human queue instead of shipping as wins.',
    codeRef: { snippetId: 'pairwise-json', highlightLines: [3, 4] },
    metrics: { toolCalls: 2, estCostUsd: 0.023, latencyMs: 1800 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'In an orchestration runtime the two orderings are independent, idempotent activities — a durable workflow records both scores and the tie decision even if the pipeline crashes between them.',
        sourceId: 'temporal-activities',
      },
    ],
  },
  {
    id: 'jbc-04',
    beat: 'technique',
    label: 'Anchored rubric',
    description:
      'Replace holistic preference with explicit 0–2 criteria (grounding, policy adherence, resolution), each with written anchors and few-shot examples from the human audit set. Answer lengths are equalized before scoring.',
    codeRef: { snippetId: 'rubric-yaml', highlightLines: [3, 7, 8] },
    metrics: { toolCalls: 1, tokensIn: 1420, estCostUsd: 0.028, latencyMs: 1500 },
  },
  {
    id: 'jbc-05',
    beat: 'technique',
    label: 'Structured verdict',
    description:
      'Force every score through a strict output schema {score, reasons[], evidence[]} so verdicts are machine-checkable: evidence spans get matched against retrieved docs before the number counts.',
    codeRef: { snippetId: 'pairwise-json', highlightLines: [6] },
    metrics: { toolCalls: 1, cacheHits: 0, latencyMs: 700 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Hosted Structured Outputs (json_schema) guarantee the verdict parses exactly — no prose verdicts that hide a biased rationale behind fluent paragraphs.',
        sourceId: 'openai-structured-outputs',
      },
    ],
  },
  {
    id: 'jbc-06',
    beat: 'insight',
    label: 'Calibrate against humans',
    description:
      'Replay the 120-task human audit set through the calibrated pipeline: judge agreement rises from 78% (bare pairwise) to 88% (rubric + swap + schema), crossing the 85% target.',
    codeRef: { snippetId: 'judge-log', highlightLines: [8] },
    metrics: { toolCalls: 120, tokensIn: 41000, estCostUsd: 1.62, latencyMs: 158000 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Open eval harnesses make agreement reproducible: same task fixtures, multiple scoring metrics, versioned configs — the same audit replay works offline over self-hosted judges.',
        sourceId: 'lmeval-harness',
      },
    ],
  },
  {
    id: 'jbc-07',
    beat: 'insight',
    label: 'Version is part of the metric',
    description:
      'The judge provider silently promotes a new release; byte-identical answers now average −3.1. Pin model + prompt + rubric versions, stamp them on every verdict, and re-run the drift audit whenever anything swaps.',
    codeRef: { snippetId: 'judge-log', highlightLines: [9, 10] },
    metrics: { toolCalls: 120, retries: 1, estCostUsd: 1.48, latencyMs: 152000 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Agent runtimes persist verdict state with checkpoints: stamping judge versions into stored state keeps scores comparable across releases and makes drift diffs auditable.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'jbc-08',
    beat: 'case',
    label: 'Calibrated judge behind the gate',
    description:
      'The deploy gate consumes calibrated verdicts: score drops flag regressions, while ties and critical failures escalate to human reviewers — the release-gate story with a judge you can trust at 88% agreement.',
    codeRef: { snippetId: 'judge-log', highlightLines: [7, 8] },
    metrics: { toolCalls: 1, retries: 1, estCostUsd: 0.022, latencyMs: 2600 },
  },
  {
    id: 'jbc-09',
    beat: 'case',
    label: 'Three-judge self-consistency',
    description:
      'A 3-judge vote on identical input exposes J3 as an outlier (its prompt unpinned after v3.1); majority scoring plus outlier quarantine contained a drift the single judge would have shipped as signal.',
    codeRef: { snippetId: 'judge-log', highlightLines: [11, 12, 13] },
    metrics: { toolCalls: 3, tokensIn: 2860, estCostUsd: 0.052, latencyMs: 2400 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Multi-GPU / multi-node serving can run three small open-weights judges in parallel, keeping the self-consistency panel latency-bounded instead of 3× sequential calls.',
        sourceId: 'vllm-mp',
      },
    ],
  },
  {
    id: 'jbc-10',
    beat: 'recap',
    label: 'The calibration loop',
    description:
      'Recap the loop: human labels → anchored rubric → swap-and-average → structured verdicts → measured agreement → pinned versions → periodic drift re-audit. Do: anchors, ties, majority vote. Don’t: prose verdicts or live model tags.',
    codeRef: { snippetId: 'rubric-yaml', highlightLines: [20, 21, 22] },
    metrics: {},
  },
  {
    id: 'jbc-11',
    beat: 'recap',
    label: 'Judge economics',
    description:
      'Swap-and-average ×3 judges ≈ 7× a naive pass, so budget judges like infrastructure: cache the static rubric prefix (−$0.007 per re-score) but never cache final verdicts — versioned re-scoring must stay re-runnable.',
    codeRef: { snippetId: 'pairwise-json', highlightLines: [9] },
    metrics: { cacheHits: 1, estCostUsd: -0.007, latencyMs: -500 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Provider prompt caching bills the repeated rubric/few-shot block at a steep discount — the per-candidate suffix stays uncached, and verdicts must remain cheap to recompute on every version pin.',
        sourceId: 'anthropic-prompt-caching',
      },
    ],
  },
];

// ---------- snippets ----------

const snippets: Lesson['snippets'] = {
  'rubric-yaml': {
    lang: 'yaml',
    title: 'Anchored rubric (v2)',
    code: `anchor_rubric:
  version: v2
  criteria:
    - id: grounding
      weight: 3
      anchors:
        "0": invents entities (e.g. SKU-99)
        "2": every claim cites a provided doc span
    - id: policy_adherence
      weight: 2
      anchors: {"0": ignores refund rules, "2": follows them exactly}
    - id: resolution_completeness
      weight: 2
  length_control:
    truncate_to_tokens: 220
    equalize_format: true
  few_shot:
    source: human_audit_set
    examples_per_criterion: 2
  position_protocol:
    run_orders: [A_first, B_first]
    on_disagreement: emit_tie`,
  },
  'pairwise-json': {
    lang: 'json',
    title: 'Pairwise panel config',
    code: `{
  "evaluator": {"model": "judge-beta", "version": "2026-11-30", "temperature": 0},
  "mode": "pairwise",
  "position_bias": {"swap_and_average": true, "tie_on": "flip_disagreement"},
  "self_consistency": {"judges": 3, "aggregate": "majority", "flag": "outlier"},
  "output_schema": {"score": "number", "reasons": "string[]", "evidence": "span[]"},
  "rubric_ref": "anchor_rubric@v2",
  "calibration": {"audit_set": "human-120", "min_agreement": 0.85, "rerun_on": "judge_version_change"},
  "cache": {"prompt_prefix": true, "final_verdicts": false}
}`,
  },
  'judge-log': {
    lang: 'text',
    title: 'Judge run log: flip, calibration, drift',
    code: `→ pairwise A/B (prompt v3.2 · temp 0)
  order A|B: B wins +4.8  <- B is 520 tok, cites nonexistent SKU-99
→ flip slots B|A: B wins +2.1   (lead shrank −2.7 from ordering alone)
:: swap-avg disagreement -> TIE #211 queued for human review
→ rubric-v2 rescoring (length-capped 220 tok, few-shot anchors)
  A: grounding 2/2 · B: grounding 0/2 (invented entity)
✓ verdict {"score":1.4,"reasons":[...],"evidence":"order-A-2291 §3"} schema-valid
→ calibration replay vs human-120: agreement 78% -> 88%  (target 0.85 PASS)
!! judge-beta promoted to v3 (silent): mean score drift −3.1 on pinned inputs
:: pins: model=2026-11-30 · prompt=v3.2 · rubric=v2 -> drift audit rerun launched
→ panel v4 = J1(pinned) · J2(pinned) · J3(prompt v3.1, unpinned!)
  J1: A +8.2 · J2: A +8.0 · J3: B +9.1  <- outlier flagged, quarantined
✓ majority => A scores; J3 audit scheduled before reinstatement
✓ prompts cached · final verdicts NOT cached · re-score on any pin change`,
  },
};

// ---------- lesson export ----------

export const lesson: Lesson = {
  id: 'judge-bias-calibration',
  title: 'LLM Judges: Position Bias & Calibration',
  minutes: 12,
  difficulty: 'advanced',
  blurb:
    'Position and verbosity bias, swap-and-average, anchored rubrics — and calibrating the judge against humans.',
  prereqs: ['grounding-citation-contracts'],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [
    source('helm'),
    source('anthropic-context-engineering'),
    source('openai-structured-outputs'),
    source('temporal-activities'),
    source('langgraph-memory'),
    source('lmeval-harness'),
    source('vllm-mp'),
    source('anthropic-prompt-caching'),
  ],
  checkpointQuestion: {
    prompt:
      'A pairwise judge panel shows candidate B winning a preference eval by +4.8. What must be true before you trust that number?',
    options: [
      'The margin is large enough — big deltas mean confident signal',
      'A longer, more fluent judge prompt scores it again to confirm the margin',
      'Both answer orders were run and averaged, and agreement vs a pinned-versioned human audit set was measured',
      'The verdicts were cached so every future run replays the same result',
    ],
    correctIndex: 2,
    explanation:
      'Position bias inflates single-ordering margins; swap-and-average turns that into ties. A judge is only trustworthy once calibrated against human labels at pinned model/prompt versions — and caching final verdicts would freeze exactly the re-scoring that version drift requires.',
  },
};
