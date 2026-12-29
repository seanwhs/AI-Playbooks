// Visual design tokens — Master Prompt v2.0 §1.1.
// Hex values are the source of truth; the matching CSS variables are defined
// in src/index.css and swapped by the `.dark` class on <html>.

import type { Callout, NodeState, SceneEdge, SceneToken } from './types';

export const tokens = {
  canvas: { light: '#F8FAFC', dark: '#0B1120' },
  surface: { light: '#FFFFFF', dark: '#111827' },
  border: { light: '#E2E8F0', dark: '#1F2937' },
  text: { light: '#0F172A', dark: '#E5E7EB' },
  muted: { light: '#64748B', dark: '#94A3B8' },
  semantic: {
    active: { light: '#0284C7', dark: '#38BDF8' }, // Active Token/Router Path — Cyan/Blue
    conflict: { light: '#D97706', dark: '#F59E0B' }, // Retry/Throttling/Ambiguity — Amber
    error: { light: '#DC2626', dark: '#F87171' }, // Hallucination/Schema Fail/Abort — Red
    ok: { light: '#059669', dark: '#34D399' }, // Grounded/Cache Hit/Eval Pass — Emerald
    dead: { light: '#94A3B8', dark: '#475569' }, // Evicted Context/Pruned Branch — Slate/Dashed
  },
  font: {
    mono: "'JetBrains Mono', 'IBM Plex Mono', ui-monospace, monospace",
    sans: "system-ui, -apple-system, 'Segoe UI', sans-serif",
  },
} as const;

// Motion tokens (§1.1): transform/opacity only, 180ms; dashoffset capped at 400ms.
export const MOTION =
  'transform 180ms cubic-bezier(0.4, 0, 0.2, 1), opacity 180ms cubic-bezier(0.4, 0, 0.2, 1)';
export const MOTION_DASH = 'stroke-dashoffset 400ms cubic-bezier(0.4, 0, 0.2, 1)';

type EdgeState = NonNullable<SceneEdge['state']>;

/** Stroke color for a node in a given state (CSS variable reference). */
export function nodeStrokeVar(state: NodeState | undefined): string {
  switch (state) {
    case 'active':
    case 'locked':
      return 'var(--c-active)';
    case 'mutated':
    case 'conflict':
      return 'var(--c-conflict)';
    case 'hit':
      return 'var(--c-ok)';
    case 'spill':
      return 'var(--c-error)';
    case 'dead':
      return 'var(--c-dead)';
    case undefined:
    case 'idle':
      return 'var(--c-border-strong)';
  }
}

/** Fill tint color for a node/cell in a given state. */
export function nodeFillVar(state: NodeState | undefined): string {
  switch (state) {
    case 'active':
    case 'locked':
      return 'var(--c-active)';
    case 'mutated':
    case 'conflict':
      return 'var(--c-conflict)';
    case 'hit':
      return 'var(--c-ok)';
    case 'spill':
      return 'var(--c-error)';
    case 'dead':
      return 'var(--c-dead)';
    case undefined:
    case 'idle':
      return 'var(--c-muted)';
  }
}

/** Whether a node in this state renders with a dashed outline. */
export function isDashedState(state: NodeState | undefined): boolean {
  return state === 'locked' || state === 'dead';
}

/** Edge line color for its state. */
export function edgeColorVar(state: EdgeState | undefined): string {
  switch (state) {
    case 'active':
      return 'var(--c-active)';
    case 'conflict':
      return 'var(--c-conflict)';
    case 'dashed':
      return 'var(--c-dead)';
    case undefined:
    case 'idle':
      return 'var(--c-muted)';
  }
}

/** Dash pattern per edge state/kind. */
export function edgeDash(state: EdgeState | undefined, kind: SceneEdge['kind']): string | undefined {
  if (state === 'dashed') return '6 4';
  switch (kind) {
    case 'fallback':
      return '7 5';
    case 'checkpoint':
      return '2 4';
    case 'citation':
      return '4 5';
    case 'retrieval':
      return '8 4';
    case undefined:
      return undefined;
    default:
      return undefined;
  }
}

/** Callout tone → color variable. */
export function toneVar(tone: Callout['tone']): string {
  switch (tone) {
    case 'info':
      return 'var(--c-active)';
    case 'warn':
      return 'var(--c-conflict)';
    case 'error':
      return 'var(--c-error)';
    case 'ok':
      return 'var(--c-ok)';
  }
}

/** Token kind → accent color variable. */
export function tokenColorVar(kind: SceneToken['kind']): string {
  switch (kind) {
    case 'query':
      return 'var(--c-active)';
    case 'read':
      return 'var(--c-ok)';
    case 'write':
      return 'var(--c-conflict)';
    case 'tool-req':
      return 'var(--c-active)';
    case 'flush':
      return 'var(--c-dead)';
  }
}
