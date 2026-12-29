// Gate V6 — determinism snapshots: render each lesson at every step in jsdom
// and snapshot the serialized SceneSpec. A diff fails the build; intentional
// scene changes require `npm run test:update` in the same PR (§9.8).

import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SceneRenderer } from '../src/components/diagram/SceneRenderer';
import { loadAllLessons } from './catalog';
import type { Lesson } from '../src/data/types';

// Top-level await is supported by Vitest's ESM transform.
const LESSONS: Lesson[] = await loadAllLessons();

describe('Gate V6: deterministic SceneSpec snapshots', () => {
  for (const lesson of LESSONS) {
    describe(lesson.id, () => {
      lesson.steps.forEach((step, i) => {
        it(`step ${i + 1} (${step.id}) renders deterministically`, () => {
          const scene = lesson.steps[i]?.scene;
          expect(scene).toBeDefined();
          const { unmount } = render(
            <SceneRenderer
              spec={scene as NonNullable<typeof scene>}
              title={`${lesson.title} — step ${i + 1}: ${step.label}`}
              description={step.description}
            />,
          );
          expect(JSON.stringify(scene, null, 2)).toMatchSnapshot(`scene-${lesson.id}-${i}`);
          unmount();
        });
      });
    });
  }
});
