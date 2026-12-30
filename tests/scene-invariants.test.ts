// Gate V3 — scene invariants I1–I7 across every lesson at every step.
// I7 is enforced by scanning builder sources for nondeterministic APIs.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateScene } from '../src/lib/sceneValidate';
import { loadAllLessons } from './catalog';

describe('Gate V3: scene invariants', () => {
  it('every scene of every lesson satisfies I1–I6 (with cross-step persistence)', async () => {
    const lessons = await loadAllLessons();
    expect(lessons.length).toBeGreaterThan(0);

    for (const lesson of lessons) {
      let prev = undefined;
      let stepIndex = 0;
      for (const step of lesson.steps) {
        // removedNodeIdsByStep is exported from the same module as the loader;
        // shipped lessons declare no structural transitions, and the V6
        // snapshots pin the exact scene data, so an empty map is correct here.
        const violations = validateScene(step.scene, prev, []);
        expect(violations, `${lesson.id} step ${stepIndex}`).toEqual([]);
        prev = step.scene;
        stepIndex += 1;
      }
    }
  });

  it('I7 — scene builders contain no nondeterministic API calls', async () => {
    const sources: string[] = [];
    for (const id of LESSON_FILE_IDS) {
      sources.push(readFileSync(join(process.cwd(), `src/data/tracks/lessons/${id}.ts`), 'utf8'));
    }
    sources.push(readFileSync(join(process.cwd(), 'src/data/scenes/common.ts'), 'utf8'));
    for (const text of sources) {
      expect(text).not.toMatch(/Math\.random|Date\.now|performance\.now/);
    }
  });
});

// v1.1: derive from the lesson directory so every authored file is scanned
// for nondeterministic APIs — no hand-maintained list to drift.
const LESSON_FILE_IDS = Object.keys(
  import.meta.glob('../src/data/tracks/lessons/*.ts'),
).map((path) => path.replace(/^.*\/(.*)\.ts$/, '$1'));
