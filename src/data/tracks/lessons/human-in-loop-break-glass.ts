// Lesson: human-in-loop-break-glass — "Human-in-the-Loop & Break-Glass Approvals".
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

function req(cells: SceneCell[], sublabel: string, state?: NodeState): SceneNode {
  return node('req', 'message', 'Action Plan', 24, 40, 190, 150, { sublabel, state, cells });
}

function risk(cells: SceneCell[], sublabel: string, state?: NodeState): SceneNode {
  return node('risk', 'router', 'Risk Tier', 262, 60, 200, 200, { sublabel, state, cells });
}

function gate(cells: SceneCell[], sublabel: string, state?: NodeState): SceneNode {
  return node('gate', 'checkpoint', 'Approval Gate', 510, 32, 216, 168, { sublabel, state, cells });
}

function human(cells: SceneCell[], sublabel: string, state?: NodeState): SceneNode {
  return node('human', 'tool', 'Human Reviewer', 510, 244, 216, 92, { sublabel, state, cells });
}

function glass(cells: SceneCell[], sublabel: string, state?: NodeState): SceneNode {
  return node('glass', 'cache', 'Break-Glass', 766, 244, 168, 92, { sublabel, state, cells });
}

function crm(cells: SceneCell[], sublabel: string, state?: NodeState): SceneNode {
  return node('crm', 'tool', 'System of Record', 262, 276, 200, 60, { sublabel, state, cells });
}

function audit(cells: SceneCell[], sublabel: string, state?: NodeState): SceneNode {
  return node('audit', 'checkpoint', 'Audit Ledger', 766, 32, 168, 168, { sublabel, state, cells });
}

// ---------- edges ----------

function baseEdges(): ReturnType<typeof edge>[] {
  return [
    edge('e-req-risk', 'req', 'risk', 'prompt-flow', { label: 'proposed ops' }),
    edge('e-risk-gate', 'risk', 'gate', 'checkpoint', { label: 'tiered' }),
    edge('e-gate-human', 'gate', 'human', 'tool-call', { label: 'approval request' }),
    edge('e-gate-crm', 'gate', 'crm', 'tool-call', { label: 'commit' }),
    edge('e-human-gate', 'human', 'gate', 'checkpoint', { label: 'verdict' }),
    edge('e-crm-audit', 'crm', 'audit', 'checkpoint', { label: 'receipt' }),
    edge('e-glass-crm', 'glass', 'crm', 'fallback', { label: 'bypass' }),
    edge('e-glass-audit', 'glass', 'audit', 'checkpoint', { label: 'incident' }),
  ];
}

// ---------- per-step scenes ----------

function s1(): SceneSpec {
  const nodes = [
    req(
      [
        cell('op1', 'crm.purge(stale>180d)', 'conflict'),
        cell('count', '400 deletes', 'conflict'),
        cell('undo', 'no snapshot taken', 'dead'),
      ],
      '“tidy the pipeline first”',
      'active',
    ),
    risk(
      [
        cell('tiers', 'not defined', 'dead'),
        cell('reversible', 'never checked', 'conflict'),
        cell('blast', 'never estimated', 'conflict'),
      ],
      'no classifier · no routing',
      'idle',
    ),
    gate(
      [
        cell('wired', 'no · direct execution', 'dead'),
        cell('preview', 'no diff shown', 'dead'),
      ],
      'bypassed by default',
      'idle',
    ),
    human([cell('queue', 'this action never queued', 'dead')], 'never consulted', 'idle'),
    glass([cell('state', 'not implemented', 'idle')], 'n/a', 'idle'),
    crm(
      [
        cell('before', '400 rows', 'idle'),
        cell('after', '0 rows', 'dead'),
        cell('soft', 'hard delete · no tombstone', 'dead'),
      ],
      '400 records deleted',
      'conflict',
    ),
    audit([cell('a1', 'deleted 400 · by: agent', 'mutated')], 'one line · no context', 'mutated'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-req-risk': { state: 'active' },
    'e-risk-gate': { state: 'dashed' },
    'e-gate-crm': { state: 'conflict' },
    'e-gate-human': { state: 'dashed' },
    'e-crm-audit': { state: 'active' },
    'e-glass-crm': { state: 'dashed' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-plan', 'delete ×400', 470, 130, 'tool-req', 'moving')],
    callout(
      40,
      356,
      'The agent decides the CRM is messy and calls bulk delete: 400 records, gone.\nNothing gated it — the plan went from model output to side effect with no stop.\nHard delete, no snapshot, no approval, no undo.',
      'error',
    ),
  );
}

function s2(): SceneSpec {
  const nodes = [
    req(
      [
        cell('op1', 'restore 400 rows?', 'conflict'),
        cell('backup', '90d nightly · 11 unknown', 'dead'),
        cell('cost', '$180k pipeline reopened', 'dead'),
      ],
      '12 hours later',
      'conflict',
    ),
    risk(
      [
        cell('tiers', 'still undefined', 'dead'),
        cell('irreversible', 'would be tier 3', 'idle'),
      ],
      'no tier existed to catch it',
      'idle',
    ),
    gate(
      [
        cell('queue', '60 items pending', 'spill'),
        cell('opened', 'avg 2.0s per item', 'conflict'),
        cell('decide', 'approve_all in 2m 04s', 'mutated'),
      ],
      'gate added after the fact',
      'conflict',
    ),
    human(
      [
        cell('clicks', '60 approvals · 122s total', 'mutated'),
        cell('read', 'titles only · no diff', 'conflict'),
        cell('trust', '“the agent is usually right”', 'mutated'),
      ],
      'rubber stamp',
      'mutated',
    ),
    glass([cell('state', 'no path · no owner paged', 'idle')], 'not implemented', 'idle'),
    crm(
      [
        cell('after', '0 rows', 'dead'),
        cell('window', '11 rows unrecoverable', 'dead'),
        cell('later', '11 of 60 approvals high-risk', 'conflict'),
      ],
      'irreversible + unreviewed',
      'dead',
    ),
    audit(
      [
        cell('a1', 'agent action had no approver', 'mutated'),
        cell('a2', '60 approvals by u_41 in 122s', 'mutated'),
        cell('a3', 'evidence: none attached', 'dead'),
      ],
      'log exists · proves nothing',
      'mutated',
    ),
  ];
  const edges = patchMany(baseEdges(), {
    'e-req-risk': { state: 'dashed' },
    'e-risk-gate': { state: 'active' },
    'e-gate-human': { state: 'conflict' },
    'e-human-gate': { state: 'conflict' },
    'e-gate-crm': { state: 'active' },
    'e-crm-audit': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-queue', 'approve ×60', 618, 212, 'write', 'moving')],
    callout(
      40,
      356,
      'A gate bolted on later is theatre: 60 items, 2m 04s, every one approved.\nAutomation bias did the approving — the human read titles, never the diff.\nThe gate produced 60 signatures of zero information.',
      'error',
    ),
  );
}

function s3(): SceneSpec {
  const nodes = [
    req(
      [
        cell('op1', 'note.create(...) ×3', 'active'),
        cell('op2', 'record.update ×12', 'active'),
        cell('op3', 'record.delete_bulk ×400', 'conflict'),
      ],
      'plan split per operation',
      'active',
    ),
    risk(
      [
        cell('auto_allow', 'reversible · blast ≤ 5', 'active'),
        cell('approve_preview', 'irreversible · blast ≤ 50', 'active'),
        cell('two_person', 'blast > 50 or external', 'active'),
        cell('inputs', 'reversible? × blast?', 'hit'),
      ],
      'two axes: reversibility × blast radius',
      'active',
    ),
    gate(
      [
        cell('tier1', 'pass through · log only', 'idle'),
        cell('tier2', 'hold + show diff', 'idle'),
        cell('tier3', 'hold + 2 signatures', 'idle'),
      ],
      'rules loaded · 4 defaults',
      'idle',
    ),
    human([cell('queue', 'tier 2 + tier 3 items only', 'idle')], 'queue shrank 60 → 9', 'idle'),
    glass([cell('state', 'defined · sev1 only', 'idle')], 'reserved for outages', 'idle'),
    crm(
      [
        cell('tier1', 'applied immediately', 'active'),
        cell('tier2', 'held', 'locked'),
        cell('tier3', 'held', 'locked'),
      ],
      'nothing commits unclassified',
      'mutated',
    ),
    audit([cell('a1', 'route decisions logged', 'active')], 'why + who', 'active'),
  ];
  const edges = patchMany(baseEdges(), {
    'e-req-risk': { state: 'active' },
    'e-risk-gate': { state: 'active' },
    'e-gate-crm': { state: 'active' },
    'e-gate-human': { state: 'dashed' },
    'e-crm-audit': { state: 'active' },
    'e-glass-crm': { state: 'dashed' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-tier', 'classify', 400, 120, 'read', 'moving')],
    callout(
      40,
      356,
      'Technique 1 — tier actions before anything runs. Reversible and small: auto-allow.\nIrreversible and small: approve with a preview. High blast (400 edits) or external:\ntwo people. The router sends each op down its own lane.',
      'ok',
    ),
  );
}

function s4(): SceneSpec {
  const nodes = [
    req(
      [
        cell('op3', 'record.delete_bulk ×400', 'conflict'),
        cell('meta', 'evidence + confidence 0.31', 'active'),
      ],
      'tier 3 item',
      'active',
    ),
    risk(
      [
        cell('score', 'irreversible · blast=org', 'conflict'),
        cell('route', 'two_person', 'active'),
        cell('default', 'unknown op → hold', 'locked'),
      ],
      'conservative on ambiguity',
      'active',
    ),
    gate(
      [
        cell('diff', '400 del / 0 ins / 0 upd', 'mutated'),
        cell('counts', '400 rows · 21 owners · 3 pipelines', 'active'),
        cell('ids', 'affected_ids sampled ×20', 'active'),
        cell('undo', 'snapshot pre-commit REQUIRED', 'locked'),
        cell('commit', 'not applied · dry-run', 'locked'),
      ],
      'PLAN DIFF before any write',
      'active',
    ),
    human(
      [
        cell('sees', 'diff · counts · evidence', 'active'),
        cell('window', 'min 45s before enable', 'locked'),
        cell('actions', 'approve / edit scope / reject', 'active'),
      ],
      'one reviewer, 41s of reading',
      'active',
    ),
    glass([cell('state', 'not needed here', 'idle')], 'sev1 only', 'idle'),
    crm(
      [
        cell('tier1', '15 ops applied', 'hit'),
        cell('tier3', '0 applied · held', 'locked'),
        cell('snapshot', 'taken by gate', 'locked'),
      ],
      'commit only after verdict',
      'locked',
    ),
    audit(
      [
        cell('a1', 'plan hash + diff stored', 'active'),
        cell('a2', 'reviewer id + decision + reason', 'active'),
      ],
      'decisions are replayable',
      'active',
    ),
  ];
  const edges = patchMany(baseEdges(), {
    'e-risk-gate': { state: 'active' },
    'e-gate-human': { state: 'active' },
    'e-human-gate': { state: 'active' },
    'e-gate-crm': { state: 'dashed' },
    'e-crm-audit': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-diff', 'diff + 400 del', 618, 208, 'read', 'moving')],
    callout(
      40,
      356,
      "Technique 2 — the approval screen shows the plan, not a summary: 400 del / 0 ins,\nowners affected, sampled ids, the model's evidence and its 0.31 confidence.\nThe commit button stays disabled until a snapshot exists.",
      'info',
    ),
  );
}

function s5(): SceneSpec {
  const nodes = [
    req(
      [
        cell('ctx', 'SEV1 outage · bad rows shipping', 'conflict'),
        cell('op', 'halt_automation + restore', 'active'),
      ],
      'urgent prod fix',
      'conflict',
    ),
    risk(
      [
        cell('timer', 'escalation path > 30m', 'conflict'),
        cell('route', 'break-glass allowed', 'active'),
        cell('scope', 'sev1 only · one system', 'locked'),
      ],
      'urgency is a tier too',
      'active',
    ),
    gate(
      [
        cell('path', 'bypass · 1 operator + 1 key', 'active'),
        cell('ttl', '900s then auto-revoke', 'locked'),
        cell('side_effect', 'incident auto-created', 'mutated'),
        cell('notify', 'owner + security paged', 'mutated'),
      ],
      'break glass instead of waiting',
      'mutated',
    ),
    human(
      [
        cell('role', 'owner notified, not blocking', 'active'),
        cell('after', 'retro sign-off in 24h', 'mutated'),
      ],
      'approval moves after the act',
      'mutated',
    ),
    glass(
      [
        cell('key', 'sev1-break-glass', 'active'),
        cell('ttl', '900s', 'locked'),
        cell('receipt', 'who/why/what stored', 'mutated'),
      ],
      'allowed · expensive · loud',
      'active',
    ),
    crm(
      [
        cell('apply', 'restore applied in 3m', 'active'),
        cell('guard', 'scope limited to sev1 system', 'locked'),
      ],
      'fast path exists, no silent path',
      'mutated',
    ),
    audit(
      [
        cell('a1', 'BYPASS u_07 reason=SEV1-4412', 'mutated'),
        cell('a2', 'incident INC-8842 auto-opened', 'mutated'),
        cell('a3', 'ttl expiry revoked token', 'locked'),
      ],
      'bypass writes more, not less',
      'mutated',
    ),
  ];
  const edges = patchMany(baseEdges(), {
    'e-req-risk': { state: 'active' },
    'e-risk-gate': { state: 'active' },
    'e-glass-crm': { state: 'dashed' },
    'e-glass-audit': { state: 'active' },
    'e-gate-crm': { state: 'dashed' },
    'e-crm-audit': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-glass', 'bypass + receipt', 800, 220, 'write', 'moving')],
    callout(
      40,
      356,
      'Technique 3 — break-glass, not break-in. During a SEV1 the human bypasses the gate\nfor a scoped, 900-second action, and the bypass itself is loud: incident opened, owner\npaged, ledger entry, auto-revoke. The fallback edge is allowed because it is expensive.',
      'warn',
    ),
  );
}

function s6(): SceneSpec {
  const nodes = [
    req(
      [
        cell('q1', 'can it be undone?', 'active'),
        cell('q2', 'how many rows / who?', 'active'),
      ],
      'two questions per op',
      'active',
    ),
    risk(
      [
        cell('rev+small', 'auto_allow', 'hit'),
        cell('rev+big', 'approve_preview', 'active'),
        cell('irr+small', 'approve_preview', 'active'),
        cell('irr+big', 'two_person', 'locked'),
      ],
      'matrix, not vibes',
      'active',
    ),
    gate(
      [
        cell('depth', 'matched to tier', 'locked'),
        cell('wasted', '31 auto-allowed · 0 harm', 'hit'),
        cell('spent', '9 human reviews · 4 held', 'active'),
      ],
      'attention is the scarce budget',
      'locked',
    ),
    human(
      [
        cell('before', '60 items · 2.0s each', 'conflict'),
        cell('now', '9 items · 96s each', 'active'),
      ],
      'shallower queue, deeper reading',
      'active',
    ),
    glass(
      [
        cell('rule', 'only irr+big during sev1', 'locked'),
        cell('else', 'rejected · no bypass by habit', 'dead'),
      ],
      'reserved, not routine',
      'locked',
    ),
    crm(
      [
        cell('applied', '31 tier-1 ops', 'hit'),
        cell('held', '4 tier-3 plans', 'locked'),
      ],
      'speed where it is cheap',
      'hit',
    ),
    audit(
      [
        cell('m1', 'per-tier latency tracked', 'active'),
        cell('m2', 'per-tier override rate', 'active'),
      ],
      'tier mix is a dashboard',
      'active',
    ),
  ];
  const edges = patchMany(baseEdges(), {
    'e-req-risk': { state: 'active' },
    'e-risk-gate': { state: 'active' },
    'e-gate-human': { state: 'active' },
    'e-gate-crm': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-matrix', 'rev × blast', 400, 170, 'query', 'moving')],
    callout(
      40,
      356,
      'Approval depth should scale with reversibility, not with how loud the model sounds.\nReversible + small → nobody is interrupted. Irreversible + org-wide → two humans, and\na bypass that only exists during an outage. Same day, 40 actions, 9 human minutes.',
      'info',
    ),
  );
}

function s7(): SceneSpec {
  const nodes = [
    req(
      [
        cell('op', 'bulk_update ×48 invoices', 'conflict'),
        cell('evidence', 'email: “vendor bank detail changed”', 'mutated'),
      ],
      'confident + wrong',
      'conflict',
    ),
    risk(
      [
        cell('route', 'two_person (external payout)', 'active'),
        cell('signal', 'confidence is not risk', 'locked'),
      ],
      'tier from blast, not confidence',
      'active',
    ),
    gate(
      [
        cell('shows', 'evidence + uncertainty', 'active'),
        cell('caps', '10 auto-approvals / window', 'locked'),
        cell('window', 'auto_allow off 18:00–07:00', 'locked'),
      ],
      'anti-rubber-stamp controls',
      'active',
    ),
    human(
      [
        cell('rate', '≤ 25 approvals/h per reviewer', 'locked'),
        cell('min', '45s dwell before enable', 'locked'),
        cell('why', 'sees source span of the claim', 'active'),
      ],
      'designed to slow a stamping hand',
      'locked',
    ),
    glass(
      [
        cell('guard', 'bypass rate alerted at >3/wk', 'mutated'),
      ],
      'usage is metered',
      'mutated',
    ),
    crm(
      [
        cell('state', 'batch held · 0 paid', 'locked'),
      ],
      'nothing rushed out',
      'locked',
    ),
    audit(
      [
        cell('a1', 'dwell 12s → item re-queued', 'mutated'),
        cell('a2', 'evidence span stored', 'active'),
      ],
      'reviews are measured too',
      'active',
    ),
  ];
  const edges = patchMany(baseEdges(), {
    'e-gate-human': { state: 'active' },
    'e-human-gate': { state: 'active' },
    'e-gate-crm': { state: 'dashed' },
    'e-glass-audit': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-why', 'why? + confidence', 618, 226, 'query', 'waiting')],
    callout(
      40,
      356,
      'People defer to confident automation, so the gate has to fight that: always show\nWHY (the evidence span and the uncertainty), cap how many items auto-approve in a\nwindow, and rate-limit approvals per reviewer. A 12-second review is a non-review.',
      'warn',
    ),
  );
}

function s8(): SceneSpec {
  const nodes = [
    req(
      [
        cell('op', 'appointment.cancel ×2,140', 'conflict'),
        cell('cause', 'model regression after deploy 03:08', 'conflict'),
      ],
      '03:11 · ongoing',
      'conflict',
    ),
    risk(
      [
        cell('detect', 'tier-3 rate 40× baseline', 'mutated'),
        cell('signal', 'anomaly → sev1 candidate', 'active'),
      ],
      'volume itself is a signal',
      'mutated',
    ),
    gate(
      [
        cell('mode', 'HALT automation', 'dead'),
        cell('bypass', 'operator break-glass', 'active'),
        cell('timer', 'approval SLA would be 40m', 'conflict'),
      ],
      'waiting is the wrong answer',
      'conflict',
    ),
    human(
      [
        cell('who', 'u_07 on call · paged 03:13', 'active'),
        cell('action', 'halt + restore last good', 'active'),
      ],
      'one person, in the loop, now',
      'active',
    ),
    glass(
      [
        cell('key', 'sev1-break-glass used 03:13', 'mutated'),
        cell('ttl', '900s · revoked 03:28', 'locked'),
        cell('auto', 'INC-8842 opened · owner paged', 'mutated'),
      ],
      'halted automation in 3 min',
      'active',
    ),
    crm(
      [
        cell('state', 'automation paused · 2,140 quiesced', 'locked'),
        cell('rows', 'cancelled so far: 812 · rest held', 'conflict'),
        cell('undo', 'restore point 03:05 applied', 'hit'),
      ],
      'bleeding stopped',
      'mutated',
    ),
    audit(
      [
        cell('t1', '03:11 anomaly', 'mutated'),
        cell('t2', '03:13 bypass u_07 · INC-8842', 'mutated'),
        cell('t3', '03:14 halt effective', 'hit'),
        cell('t4', '03:28 ttl revoked', 'locked'),
      ],
      'full trail, no archaeology',
      'hit',
    ),
  ];
  const edges = patchMany(baseEdges(), {
    'e-req-risk': { state: 'conflict' },
    'e-risk-gate': { state: 'conflict' },
    'e-gate-human': { state: 'active' },
    'e-glass-crm': { state: 'dashed' },
    'e-glass-audit': { state: 'active' },
    'e-crm-audit': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-halt', 'halt_all', 800, 214, 'flush', 'moving')],
    callout(
      40,
      356,
      'A regression ships at 03:08 and starts cancelling appointments — 2,140 planned.\nBreak-glass at 03:13: one operator, scoped token, 900s, auto-opened incident. Halt is\neffective in 3 minutes and the ledger says exactly who stopped it and when.',
      'error',
    ),
  );
}

function s9(): SceneSpec {
  const nodes = [
    req(
      [
        cell('op', 'payout.batch ×38', 'conflict'),
        cell('trigger', 'email: new vendor IBAN', 'mutated'),
        cell('source', 'untrusted inbound content', 'conflict'),
      ],
      '“urgent: update our vendor”',
      'conflict',
    ),
    risk(
      [
        cell('tier', 'two_person · irr + external', 'active'),
        cell('flag', 'value moved 1 hop after email', 'mutated'),
      ],
      'injection-shaped plan',
      'mutated',
    ),
    gate(
      [
        cell('diff', '38 invoices · bank_account changed', 'mutated'),
        cell('evidence', 'email body quoted inline', 'active'),
        cell('hold', '2 signatures required', 'locked'),
      ],
      'both humans see the same diff',
      'active',
    ),
    human(
      [
        cell('r1', 'u_41 approved in 46s', 'active'),
        cell('r2', 'ap_owner refused: “never emailed this”', 'active'),
      ],
      'second person had the ground truth',
      'active',
    ),
    glass(
      [
        cell('state', 'not used · no sev1', 'idle'),
        cell('policy', 'bypass cannot cover payouts', 'locked'),
      ],
      'no shortcut for money',
      'locked',
    ),
    crm(
      [
        cell('state', 'batch held · 0 paid', 'locked'),
        cell('iban', 'unchanged', 'locked'),
      ],
      'nothing moved',
      'locked',
    ),
    audit(
      [
        cell('a1', 'rejection + reason stored', 'active'),
        cell('a2', 'source email attached as span', 'mutated'),
        cell('a3', 'rule added: email-origin IBAN ⇒ block', 'hit'),
      ],
      'the catch becomes policy',
      'hit',
    ),
  ];
  const edges = patchMany(baseEdges(), {
    'e-req-risk': { state: 'conflict' },
    'e-gate-human': { state: 'active' },
    'e-human-gate': { state: 'active' },
    'e-gate-crm': { state: 'dashed' },
    'e-glass-crm': { state: 'dashed' },
    'e-crm-audit': { state: 'active' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-reject', 'reject ×38', 700, 292, 'write', 'blocked')],
    callout(
      40,
      356,
      'An injected email convinced the agent to repoint 38 invoices to a new IBAN. Two-person\nreview stopped it: the vendor owner had never sent that email. Zero paid, the email kept\nas evidence, and the rejection turned into a standing rule for email-origin bank details.',
      'ok',
    ),
  );
}

function s10(): SceneSpec {
  const nodes = [
    req(
      [
        cell('every op', 'carries tier + reason', 'locked'),
        cell('plan', 'dry-run hash before commit', 'locked'),
      ],
      'plan shape is fixed',
      'locked',
    ),
    risk(
      [
        cell('tier 1', 'reversible · ≤5 · auto', 'hit'),
        cell('tier 2', 'irreversible · ≤50 · preview', 'active'),
        cell('tier 3', 'blast >50 · two_person', 'locked'),
        cell('tier 4', 'sev1 only · break-glass', 'mutated'),
      ],
      'the whole tier table',
      'locked',
    ),
    gate(
      [
        cell('shows', 'diff · counts · evidence · confidence', 'locked'),
        cell('blocks', 'no commit without undo path or approver', 'locked'),
        cell('timeout', '4h → escalate, never auto-approve', 'dead'),
      ],
      'gate contract',
      'locked',
    ),
    human(
      [
        cell('who', 'named role per tier', 'locked'),
        cell('limit', '25/h · 45s dwell · no batch click', 'locked'),
      ],
      'reviewer contract',
      'locked',
    ),
    glass(
      [
        cell('scope', 'sev1 · 900s · named systems', 'locked'),
        cell('cost', 'incident + page + retro sign-off', 'mutated'),
      ],
      'break-glass contract',
      'locked',
    ),
    crm(
      [
        cell('writes', 'only tier-approved ops land', 'hit'),
        cell('undo', 'snapshot before every tier ≥ 2', 'locked'),
      ],
      'system of record stays clean',
      'hit',
    ),
    audit(
      [
        cell('records', 'who signed · what diff · why · expiry', 'locked'),
        cell('reviews', 'also logged · dwell time included', 'active'),
      ],
      'ledger contract',
      'hit',
    ),
  ];
  const edges = patchMany(baseEdges(), {
    'e-req-risk': { state: 'active' },
    'e-risk-gate': { state: 'active' },
    'e-gate-human': { state: 'active' },
    'e-gate-crm': { state: 'active' },
    'e-human-gate': { state: 'active' },
    'e-crm-audit': { state: 'active' },
    'e-glass-audit': { state: 'dashed' },
    'e-glass-crm': { state: 'dashed' },
  });
  return scene(
    nodes,
    edges,
    [tok('t-table', 'tier table', 470, 150, 'read', 'done')],
    callout(
      40,
      356,
      'Tier table, final: 1 reversible/small → auto + log · 2 irreversible/small → diff preview\n· 3 high blast or external payout → two people · 4 SEV1 → break-glass with 900s TTL.\nEscalation never decays into auto-approval: an expired review goes to a human, not through.',
      'ok',
    ),
  );
}

function s11(): SceneSpec {
  const nodes = [
    req(
      [
        cell('ck1', '□ every op has a tier + reason', 'locked'),
        cell('ck2', '□ plans are dry-run first', 'locked'),
      ],
      'permission inventory',
      'locked',
    ),
    risk(
      [
        cell('ck1', '□ reversibility declared, not guessed', 'locked'),
        cell('ck2', '□ unknown op defaults to hold', 'locked'),
      ],
      'classifier rules',
      'locked',
    ),
    gate(
      [
        cell('ck1', '□ diff + counts + evidence shown', 'locked'),
        cell('ck2', '□ commit blocked without undo path', 'locked'),
      ],
      'gate review',
      'locked',
    ),
    human(
      [
        cell('ck1', '□ named signer per tier', 'locked'),
        cell('ck2', '□ rate limit + dwell floor', 'locked'),
      ],
      'who signs',
      'locked',
    ),
    glass(
      [
        cell('ck1', '□ break-glass = scoped + TTL + incident', 'mutated'),
        cell('ck2', '□ bypass rate alarmed', 'mutated'),
      ],
      'urgent path',
      'mutated',
    ),
    crm(
      [
        cell('ck1', '□ snapshot precedes irreversible writes', 'locked'),
      ],
      'undo exists',
      'locked',
    ),
    audit(
      [
        cell('ck1', '□ who/what/why/expiry per decision', 'locked'),
        cell('ck2', '□ monthly replay of one rejection', 'active'),
      ],
      'what is logged',
      'hit',
    ),
  ];
  const edges = patch(baseEdges(), 'e-risk-gate', { state: 'active' });
  return scene(
    nodes,
    edges,
    [tok('t-check', 'sign-off', 150, 128, 'read', 'done')],
    callout(
      40,
      356,
      'Ask four questions per agent capability: which permission does it need, who signs\nwhen it is used, what exactly is logged, and does an undo exist? If the last answer is\n“no”, the action is tier 2 or higher — permanently — and break-glass is the only shortcut.',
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
    id: 'hig-01',
    beat: 'problem',
    label: '400 records deleted, no gate',
    description:
      'The agent decides the CRM is untidy and issues a bulk delete: 400 records, hard delete, no snapshot. Nothing between model output and side effect could have stopped it.',
    codeRef: { snippetId: 'hig-trace', highlightLines: [1, 2, 3] },
    metrics: { toolCalls: 1, tokensIn: 1100, estCostUsd: 0.003, latencyMs: 1500 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'OWASP Agentic AI names irreversible side effects without human review as a top threat and puts approval gates on high-impact actions in the mitigation set.',
        sourceId: 'owasp-agentic-ai',
      },
      {
        runtime: 'hosted-api',
        summary:
          'Anthropic\'s agent guidance keeps a human in the loop for consequential steps and prefers composable workflows over full autonomy where errors are expensive.',
        sourceId: 'anthropic-building-agents',
      },
    ],
  },
  {
    id: 'hig-02',
    beat: 'problem',
    label: 'Approval fatigue = rubber stamp',
    description:
      'A gate added after the incident queues 60 items. The reviewer clears them in 2m04s — 2 seconds per item, titles only, no diffs. Eleven of those approvals were high risk.',
    codeRef: { snippetId: 'hig-trace', highlightLines: [5, 6, 7] },
    metrics: { toolCalls: 60, tokensIn: 4200, estCostUsd: 0.014, latencyMs: 124000 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'NIST AI RMF treats human oversight as a measured function, not a checkbox: override rates and reviewer workload belong in the Govern/Manage functions.',
        sourceId: 'nist-ai-rmf',
      },
    ],
  },
  {
    id: 'hig-03',
    beat: 'technique',
    label: 'Tier by reversibility × risk',
    description:
      'Every planned operation is classified before execution: reversible and small auto-allows, irreversible and small needs an approve-preview, high blast or external needs two people.',
    codeRef: { snippetId: 'hig-tiers', highlightLines: [1, 2, 3, 4, 5, 6, 7, 8] },
    metrics: { toolCalls: 1, tokensIn: 260, estCostUsd: 0.001, latencyMs: 90 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'In a graph runtime the tier decision is a node: interrupts let the engine pause before the side-effect node and resume with the verdict as state.',
        sourceId: 'langgraph-memory',
      },
    ],
  },
  {
    id: 'hig-04',
    beat: 'technique',
    label: 'Approval UI shows the plan diff',
    description:
      'The gate holds the commit and renders the plan: 400 del / 0 ins, affected ids, owners, the evidence behind the claim, and its confidence. Commit stays disabled until a snapshot exists.',
    codeRef: { snippetId: 'hig-plan-diff', highlightLines: [9, 10, 11, 12] },
    metrics: { toolCalls: 1, tokensIn: 480, estCostUsd: 0.002, latencyMs: 41000 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Workflow patterns put an human-review step between generation and execution, so the reviewed artifact is a structured plan rather than free text.',
        sourceId: 'anthropic-building-agents',
      },
      {
        runtime: 'agent-runtime',
        summary:
          'MCP tool metadata (destructive / idempotent hints) is what lets the gate build a meaningful diff card instead of asking about an opaque call.',
        sourceId: 'mcp-tools',
      },
    ],
  },
  {
    id: 'hig-05',
    beat: 'technique',
    label: 'Break-glass with receipts',
    description:
      'For SEV1 fixes the gate can be bypassed, but the bypass is scoped (one system), short-lived (900s), auto-creates an incident, pages the owner, and writes more to the ledger than the normal path.',
    codeRef: { snippetId: 'hig-tiers', highlightLines: [17, 18, 19, 20, 21] },
    metrics: { toolCalls: 2, tokensIn: 300, estCostUsd: 0.001, latencyMs: 1800 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'Durable execution models this directly: a signal unblocks a waiting workflow, and the bypass becomes an auditable event with its own timeout and compensation.',
        sourceId: 'temporal-activities',
      },
    ],
  },
  {
    id: 'hig-06',
    beat: 'insight',
    label: 'Depth follows reversibility',
    description:
      'Approval depth should scale with how hard a mistake is to undo, not with how confident the model sounds. Tiers cut human minutes per day from 122 to 9 while holding every org-wide plan.',
    codeRef: { snippetId: 'hig-tiers', highlightLines: [9, 10, 11, 13, 14, 15, 16] },
    metrics: { toolCalls: 40, tokensIn: -3600, estCostUsd: -0.008, latencyMs: 540000 },
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'OWASP frames human review as a risk-proportionate control: the mitigation targets consequential actions, so reversible steps should cost no attention.',
        sourceId: 'owasp-agentic-ai',
      },
    ],
  },
  {
    id: 'hig-07',
    beat: 'insight',
    label: 'Design against automation bias',
    description:
      'Reviewers defer to confident output, so the gate shows evidence plus uncertainty, caps auto-approved items per window, turns off auto-allow overnight, and rate-limits approvals per reviewer with a dwell floor.',
    codeRef: { snippetId: 'hig-tiers', highlightLines: [22, 23, 24, 25, 26] },
    metrics: { toolCalls: 0, latencyMs: 45000 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'NIST AI RMF\'s Measure/Manage functions are where oversight quality gets instrumented: track override rate, dwell time, and the mix of auto-approved actions.',
        sourceId: 'nist-ai-rmf',
      },
    ],
  },
  {
    id: 'hig-08',
    beat: 'case',
    label: 'Regression mass-cancels appointments',
    description:
      'A 03:08 deploy starts planning 2,140 cancellations. Break-glass at 03:13 halts automation with a scoped 900s token, opens INC-8842, pages the owner, and restores; the ledger timestamps every step.',
    codeRef: { snippetId: 'hig-trace', highlightLines: [12, 13, 14] },
    metrics: { toolCalls: 4, tokensIn: 1600, estCostUsd: 0.006, latencyMs: 180000, retries: 0 },
    runtimeNotes: [
      {
        runtime: 'agent-runtime',
        summary:
          'A halt is an activity with a compensation: the durable log records the pause signal, the restore call, and the exact scope the bypass was allowed to touch.',
        sourceId: 'temporal-activities',
      },
      {
        runtime: 'open-weights',
        summary:
          'Self-hosted rollbacks are quick because weights and serving config are yours; ATLAS treats the AI-specific failure mode as an operational response, not a patch cycle.',
        sourceId: 'mitre-atlas',
      },
    ],
  },
  {
    id: 'hig-09',
    beat: 'case',
    label: 'Two-person rule catches an injected IBAN',
    description:
      'An email claiming the vendor changed bank details drives a 38-invoice payout batch. The gate routes it to two-person; the vendor owner never sent the email, so the batch is held, evidence kept, and a rule is written.',
    codeRef: { snippetId: 'hig-trace', highlightLines: [15, 16] },
    metrics: { toolCalls: 2, tokensIn: 900, estCostUsd: 0.004, latencyMs: 62000 },
    runtimeNotes: [
      {
        runtime: 'hosted-api',
        summary:
          'Greshake et al. show indirect injection arriving through content the model trusts (email), making the tool call the payload — exactly the payout case here.',
        sourceId: 'greshake-ipi',
      },
      {
        runtime: 'agent-runtime',
        summary:
          'OWASP\'s mitigations for agent tool misuse include requiring a second approver for irreversible external effects such as payments.',
        sourceId: 'owasp-agentic-ai',
      },
    ],
  },
  {
    id: 'hig-10',
    beat: 'recap',
    label: 'The tier table',
    description:
      'Tier 1 reversible/small: auto with a log line. Tier 2 irreversible/small: diff preview. Tier 3 high blast or external: two named signatures. Tier 4 SEV1: break-glass with TTL and an auto-incident.',
    codeRef: { snippetId: 'hig-plan-diff', highlightLines: [4, 5, 6, 7, 8] },
    metrics: {},
    runtimeNotes: [
      {
        runtime: 'open-weights',
        summary:
          'Whichever runtime executes the tool, the tier contract lives outside the model: NIST AI RMF asks for documented accountability per action class.',
        sourceId: 'nist-ai-rmf',
      },
    ],
  },
  {
    id: 'hig-11',
    beat: 'recap',
    label: 'Oversight checklist',
    description:
      'Per capability: which permission, who signs, what is logged, and does an undo exist. Plus a monthly replay of one rejection and an alarm if bypasses exceed three a week.',
    codeRef: { snippetId: 'hig-tiers', highlightLines: [12, 13, 14, 15, 16] },
    metrics: { toolCalls: 0 },
  },
];

// ---------- snippets ----------

const snippets: Lesson['snippets'] = {
  'hig-tiers': {
    lang: 'yaml',
    title: 'Action tiers + reviewer limits',
    code: `action_tiers:
  auto_allow:
    requires:
      reversible: true
      blast_radius_max: 5
    post: audit_only
  approve_preview:
    requires:
      reversible: false
      blast_radius_max: 50
    shows: [plan_diff, counts, affected_ids, confidence]
    timeout: 15m
  two_person:
    threshold: blast_radius > 50 OR (irreversible AND external)
    second_role: resource_owner
    window: 4h
break_glass:
  allowed_for: [sev1_prod_fix]
  ttl_seconds: 900
  auto_incident: true
  notify: [service_owner, security]
reviewer_limits:
  max_auto_approved_batch: 10
  min_review_seconds: 45
  rate_per_hour: 25
  auto_allow_off_hours: "18:00-07:00"`,
  },
  'hig-plan-diff': {
    lang: 'json',
    title: 'Approval request: diff before commit',
    code: `{
  "plan_id": "plan-7731",
  "actions": [
    {
      "op": "crm.record.delete_bulk",
      "count": 400,
      "reversible": false,
      "blast_radius": "org",
      "evidence": "last_touched > 180d, owner=acct-ops",
      "confidence": 0.31,
      "tier": "two_person",
      "diff_preview": "400 del / 0 ins / 0 upd"
    }
  ],
  "gate": { "approvers": 2, "undo_exists": false, "decision": "held" },
  "ledger": { "entry": "AUD-9912", "signed_by": ["u_41", "u_07"] }
}`,
  },
  'hig-trace': {
    lang: 'text',
    title: 'Redacted trace: unguarded delete → tiered oversight',
    code: `→ 14:02 agent plan: bulk_purge(filters={stale:>180d})
  tier: NONE (gate not wired) · reversible: false · rows: 400
← crm.records.deleted = 400 · audit line: "cleanup"
:: 12h later: 400 opportunities gone · 11 unrecoverable · no snapshot
→ 14:40 approval queue: 60 pending items
  reviewer u_41: 60 clicks in 2m04s · avg 2.0s/item · approve_all
:: automation bias: 11 approved items later rated high-risk
→ tiers wired · classifier = reversibility × blast radius
  bulk_purge(400) → two_person · diff 400 del / 0 ins · ids sampled
  reviewer sees evidence + confidence 0.31 → rejects · snapshot kept
✓ crm untouched · 31 tier-1 ops applied without interrupting anyone
→ 03:11 SEV1: regression plans 2,140 appointment.cancel
  break_glass 03:13 (ttl 900s) · INC-8842 auto-opened · owner paged
  halt effective 03:14 → 3 min · 812 cancelled, 1,328 never applied
→ 09:40 invoice_batch ×38 · evidence: "vendor bank detail changed"
  two_person → owner: "we never sent that" → held · 0 paid · rule added`,
  },
};

// ---------- lesson export ----------

export const lesson: Lesson = {
  id: 'human-in-loop-break-glass',
  title: 'Human-in-the-Loop & Break-Glass Approvals',
  minutes: 12,
  difficulty: 'intermediate',
  blurb: 'Risk tiers, dry-run diffs, and break-glass receipts.',
  prereqs: ['sandbox-least-privilege'],
  snippets,
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [
    source('nist-ai-rmf'),
    source('owasp-agentic-ai'),
    source('anthropic-building-agents'),
    source('langgraph-memory'),
    source('temporal-activities'),
    source('mcp-tools'),
    source('greshake-ipi'),
    source('mitre-atlas'),
  ],
  checkpointQuestion: {
    prompt:
      'An agent wants to run an irreversible bulk edit over 400 external records at 02:00, with no outage declared. What should oversight look like?',
    options: [
      'Auto-allow, because tier-1 actions are logged and the model reported high confidence',
      'Two-person approval with the plan diff, counts and evidence shown; auto-allow is off outside business hours and an expired review escalates instead of passing',
      'Break-glass, since bulk edits are urgent by definition, then notify the owner tomorrow',
      'One reviewer with a 5-second acknowledge button, to keep the queue moving',
    ],
    correctIndex: 1,
    explanation:
      'High blast plus irreversible means the deepest tier: two named signatures over a real diff. Break-glass is scoped to SEV1 and costs a receipt; short single-reviewer clicks just manufacture rubber stamps.',
  },
};
