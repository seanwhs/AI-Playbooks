// Shared SceneSpec builder helpers — Master Prompt v2.0 §9.
// Deterministic: pure functions, explicit coordinates, no time/random inputs.

import type {
  Callout,
  NodeState,
  SceneCell,
  SceneEdge,
  SceneNode,
  SceneSpec,
  SceneToken,
} from '../types';

export const VB: [number, number] = [960, 460];

export interface NodeOpts {
  sublabel?: string | undefined;
  state?: NodeState | undefined;
  cells?: SceneCell[] | undefined;
}

export function node(
  id: string,
  kind: SceneNode['kind'],
  label: string,
  x: number,
  y: number,
  width: number,
  height: number,
  opts: NodeOpts = {},
): SceneNode {
  return {
    id,
    kind,
    label,
    x,
    y,
    width,
    height,
    sublabel: opts.sublabel,
    state: opts.state,
    cells: opts.cells,
  };
}

export function cell(key: string, val?: string | undefined, state?: NodeState | undefined): SceneCell {
  return { key, val, state };
}

export interface EdgeOpts {
  label?: string | undefined;
  state?: SceneEdge['state'] | undefined;
}

export function edge(
  id: string,
  from: string,
  to: string,
  kind: SceneEdge['kind'],
  opts: EdgeOpts = {},
): SceneEdge {
  return { id, from, to, kind, label: opts.label, state: opts.state };
}

export function tok(
  id: string,
  label: string,
  x: number,
  y: number,
  kind: SceneToken['kind'],
  state?: SceneToken['state'] | undefined,
): SceneToken {
  return { id, label, x, y, kind, state };
}

export function callout(x: number, y: number, text: string, tone: Callout['tone']): Callout {
  return { x, y, text, tone };
}

export function scene(
  nodes: SceneNode[],
  edges: SceneEdge[],
  tokens?: SceneToken[] | undefined,
  calloutSpec?: Callout | undefined,
): SceneSpec {
  return { viewBox: VB, nodes, edges, tokens, callout: calloutSpec };
}

/**
 * Pure clone-and-mutate: returns a new array where the item with `id` is
 * shallow-merged with `overrides` (Master Prompt v2.0 §9.3).
 */
export function patch<T extends { id: string }>(
  items: readonly T[],
  id: string,
  overrides: Partial<T>,
): T[] {
  return items.map((it) => (it.id === id ? ({ ...it, ...overrides } as T) : it));
}

/**
 * Multi-id variant of {@link patch}: patches several items against the SAME
 * base array (never concatenate full patched arrays — that would duplicate
 * ids and violate invariant I1).
 */
export function patchMany<T extends { id: string }>(
  items: readonly T[],
  overrides: Record<string, Partial<T>>,
): T[] {
  return items.map((it) =>
    it.id in overrides ? ({ ...it, ...overrides[it.id] } as T) : it,
  );
}
