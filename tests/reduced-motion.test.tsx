// Gate V10 — reduced-motion: under (prefers-reduced-motion: reduce), all
// diagram transitions collapse to instant swaps (inline transition: none).
// The CSS @media block in index.css additionally forces 0ms globally.

import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SceneRenderer } from '../src/components/diagram/SceneRenderer';
import { loadLesson } from './catalog';
import { setReducedMotion } from './setup';
import type { SceneSpec } from '../src/data/types';

const spec: SceneSpec = {
  viewBox: [960, 460],
  nodes: [
    { id: 'a', kind: 'router', label: 'Agent', x: 40, y: 40, width: 160, height: 64, state: 'active' },
    { id: 'b', kind: 'tool', label: 'Tool', x: 400, y: 120, width: 160, height: 64, state: 'idle' },
  ],
  edges: [{ id: 'e1', from: 'a', to: 'b', kind: 'tool-call', state: 'active' }],
  tokens: [{ id: 't1', label: 'req', x: 300, y: 90, kind: 'tool-req', state: 'moving' }],
  callout: undefined,
};

describe('Gate V10: reduced motion collapses transitions', () => {
  it('node/edge/token transitions are "none" when reduced motion is set', async () => {
    setReducedMotion(true);
    const { container } = render(<SceneRenderer spec={spec} title="Reduced motion" />);
    const node = container.querySelector('[data-node-id="a"]') as SVGGElement;
    const edge = container.querySelector('[data-edge-id="e1"]') as SVGGElement;
    const token = container.querySelector('[data-token-id="t1"]') as SVGGElement;
    expect(node.style.transition).toBe('none');
    expect(edge.style.transition).toBe('none');
    expect(token.style.transition).toBe('none');
    expect(node.style.transform).toContain('translate(40px, 40px)');
  });

  it('transitions use the 180ms motion token otherwise', async () => {
    setReducedMotion(false);
    const { container } = render(<SceneRenderer spec={spec} title="Full motion" />);
    const node = container.querySelector('[data-node-id="a"]') as SVGGElement;
    expect(node.style.transition).toContain('180ms');
    expect(node.style.transition).toContain('transform');
    expect(node.style.transition).toContain('opacity');
  });

  it('a real lesson scene glides nodes between steps via stable ids', async () => {
    setReducedMotion(false);
    const lesson = await loadLesson('context-compaction');
    const s1 = lesson.steps[0]?.scene;
    const s2 = lesson.steps[1]?.scene;
    expect(s1).toBeDefined();
    expect(s2).toBeDefined();
    const ids1 = new Set((s1 as SceneSpec).nodes.map((n) => n.id));
    const ids2 = new Set((s2 as SceneSpec).nodes.map((n) => n.id));
    for (const id of ids1) {
      expect(ids2.has(id), `node ${id} must persist between steps 1–2 for glide`).toBe(true);
    }
  });
});
