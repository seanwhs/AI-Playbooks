// Scene invariant checks (I1–I7) — Master Prompt v2.0 §3.1.
// Violations throw in dev builds; prod builds skip the check (strip cost).

import type { SceneSpec } from '../data/types';

export interface SceneViolation {
  rule: 'I1' | 'I2' | 'I3' | 'I4' | 'I5' | 'I6' | 'I7';
  message: string;
}

const NODE_STATES = new Set([
  'idle',
  'active',
  'mutated',
  'locked',
  'conflict',
  'dead',
  'hit',
  'spill',
]);
const EDGE_STATES = new Set(['idle', 'active', 'conflict', 'dashed']);
const TOKEN_STATES = new Set(['moving', 'waiting', 'blocked', 'done']);
const NODE_KINDS = new Set([
  'context-window',
  'chunk',
  'message',
  'router',
  'tool',
  'retriever',
  'cache',
  'judge',
  'checkpoint',
]);

/**
 * Validates one scene; pass `prev` and `removedIds` (from builder metadata)
 * to enforce the node-persistence rule I6.
 */
export function validateScene(
  spec: SceneSpec,
  prev?: SceneSpec,
  removedIds: readonly string[] = [],
): SceneViolation[] {
  const out: SceneViolation[] = [];
  const [vw, vh] = spec.viewBox;

  // I1 — unique ids
  const nodeIds = new Set<string>();
  for (const n of spec.nodes) {
    if (nodeIds.has(n.id)) out.push({ rule: 'I1', message: `duplicate node id "${n.id}"` });
    nodeIds.add(n.id);
  }
  const edgeIds = new Set<string>();
  for (const e of spec.edges) {
    if (edgeIds.has(e.id)) out.push({ rule: 'I1', message: `duplicate edge id "${e.id}"` });
    edgeIds.add(e.id);
  }
  for (const t of spec.tokens ?? []) {
    if (nodeIds.has(t.id) || edgeIds.has(t.id)) {
      out.push({ rule: 'I1', message: `token id "${t.id}" collides with node/edge` });
    }
  }

  // I2 — edge endpoints resolve
  for (const e of spec.edges) {
    if (!nodeIds.has(e.from) || !nodeIds.has(e.to)) {
      out.push({ rule: 'I2', message: `edge "${e.id}" references missing node (${e.from} → ${e.to})` });
    }
  }

  // I3 — node bounds
  for (const n of spec.nodes) {
    if (n.x < 0 || n.y < 0 || n.x + n.width > vw || n.y + n.height > vh) {
      out.push({
        rule: 'I3',
        message: `node "${n.id}" out of bounds: box [${n.x},${n.y},${n.width},${n.height}] vs viewBox [${vw},${vh}]`,
      });
    }
  }

  // I4 — states drawn from the unions
  for (const n of spec.nodes) {
    if (!NODE_KINDS.has(n.kind)) {
      out.push({ rule: 'I4', message: `node "${n.id}" has unknown kind "${n.kind}"` });
    }
    if (n.state !== undefined && !NODE_STATES.has(n.state)) {
      out.push({ rule: 'I4', message: `node "${n.id}" has raw state "${String(n.state)}"` });
    }
    for (const c of n.cells ?? []) {
      if (c.state !== undefined && !NODE_STATES.has(c.state)) {
        out.push({ rule: 'I4', message: `cell "${c.key}" on "${n.id}" has raw state "${String(c.state)}"` });
      }
    }
  }
  for (const e of spec.edges) {
    if (e.state !== undefined && !EDGE_STATES.has(e.state)) {
      out.push({ rule: 'I4', message: `edge "${e.id}" has raw state "${String(e.state)}"` });
    }
  }
  for (const t of spec.tokens ?? []) {
    if (t.state !== undefined && !TOKEN_STATES.has(t.state)) {
      out.push({ rule: 'I4', message: `token "${t.id}" has raw state "${String(t.state)}"` });
    }
  }

  // I5 — token placement
  for (const t of spec.tokens ?? []) {
    if (t.x < 0 || t.y < 0 || t.x > vw || t.y > vh) {
      out.push({ rule: 'I5', message: `token "${t.id}" out of bounds at [${t.x},${t.y}]` });
    }
  }

  // I6 — node persistence across steps (unless declared structural transition)
  if (prev) {
    const removed = new Set(removedIds);
    const prevIds = new Set(prev.nodes.map((n) => n.id));
    for (const id of prevIds) {
      if (!nodeIds.has(id) && !removed.has(id)) {
        out.push({ rule: 'I6', message: `node "${id}" disappeared without a declared nodeRemoved transition` });
      }
    }
  }

  return out;
}

const NONDETERMINISM = /Math\.random|Date\.now|performance\.now/;

export function sceneLooksNondeterministic(sourceText: string): boolean {
  return NONDETERMINISM.test(sourceText);
}

/** Throws in dev when invariants are violated (render-time guard). */
export function assertSceneInDev(
  spec: SceneSpec,
  prev?: SceneSpec,
  removedIds: readonly string[] = [],
): void {
  if (!import.meta.env.DEV) return;
  const violations = validateScene(spec, prev, removedIds);
  if (violations.length > 0) {
    const detail = violations.map((v) => `${v.rule}: ${v.message}`).join('; ');
    throw new Error(`Scene invariant violation — ${detail}`);
  }
}
