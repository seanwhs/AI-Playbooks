// Gate V7 — source grounding: ≥2 sources per lesson, registry membership,
// runtime-note claims mapped to scoped sources, and code refs resolving.

import { describe, expect, it } from 'vitest';
import { SOURCE_REGISTRY } from '../src/data/sources';
import { loadAllLessons } from './catalog';

const REGISTRY_IDS = new Set(SOURCE_REGISTRY.map((s) => s.id));

describe('Gate V7: source grounding', () => {
  it('every lesson cites ≥2 registry sources', async () => {
    const lessons = await loadAllLessons();
    for (const lesson of lessons) {
      expect(lesson.sources.length, `${lesson.id} source count`).toBeGreaterThanOrEqual(2);
      for (const s of lesson.sources) {
        expect(REGISTRY_IDS.has(s.id), `${lesson.id} cites unknown source ${s.id}`).toBe(true);
        expect(s.accessedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(s.url.startsWith('https://')).toBe(true);
      }
    }
  });

  it('every runtime note maps to a lesson source whose scope covers the runtime', async () => {
    const lessons = await loadAllLessons();
    for (const lesson of lessons) {
      const scoped = new Set(lesson.sources.flatMap((s) => s.scope));
      for (const step of lesson.steps) {
        for (const note of step.runtimeNotes ?? []) {
          expect(
            lesson.sources.some((s) => s.id === note.sourceId),
            `${lesson.id}/${step.id}: note source ${note.sourceId} not in lesson.sources`,
          ).toBe(true);
          expect(
            scoped.has(note.runtime),
            `${lesson.id}/${step.id}: runtime ${note.runtime} not covered by any cited source scope`,
          ).toBe(true);
        }
      }
    }
  });

  it('every codeRef resolves to a lesson snippet with in-range highlight lines', async () => {
    const lessons = await loadAllLessons();
    for (const lesson of lessons) {
      for (const step of lesson.steps) {
        const ref = step.codeRef;
        if (ref === undefined) continue;
        const snippet = lesson.snippets[ref.snippetId];
        expect(snippet, `${lesson.id}/${step.id}: unknown snippet ${ref.snippetId}`).toBeDefined();
        const lineCount = snippet !== undefined ? snippet.code.split('\n').length : 0;
        for (const line of ref.highlightLines) {
          expect(line, `${lesson.id}/${step.id}: highlight ${line} out of range`).toBeGreaterThanOrEqual(1);
          expect(line, `${lesson.id}/${step.id}: highlight ${line} out of range`).toBeLessThanOrEqual(lineCount);
        }
      }
    }
  });
});
