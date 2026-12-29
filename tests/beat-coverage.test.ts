// Gate V4 — beat coverage: every lesson has ≥1 step per beat, in order.
// Also checks catalog metadata ↔ lesson consistency and metric-delta sanity
// (negative deltas only for compaction/eviction/cache-save channels, §9.4).

import { describe, expect, it } from 'vitest';
import { BEAT_ORDER } from '../src/data/types';
import type { Beat } from '../src/data/types';
import { EXPECTED_LESSON_IDS, loadAllLessons, loadAllMetas } from './catalog';

const ORDER_INDEX = new Map<Beat, number>(BEAT_ORDER.map((b, i) => [b, i] as const));

describe('Gate V4: beat coverage & lesson structure', () => {
  it('every lesson has all five beats, each ≥1 step, in canonical order', async () => {
    const lessons = await loadAllLessons();
    for (const lesson of lessons) {
      const beats = lesson.steps.map((s) => s.beat);
      const indices = beats.map((b) => ORDER_INDEX.get(b));
      expect(indices.every((i) => i !== undefined), `${lesson.id}: unknown beat`).toBe(true);

      // Non-decreasing in canonical order (contiguous runs).
      for (let i = 1; i < indices.length; i++) {
        const a = indices[i - 1] ?? -1;
        const b = indices[i] ?? -1;
        expect(b, `${lesson.id}: beats out of order at step ${i}`).toBeGreaterThanOrEqual(a);
      }
      for (const beat of BEAT_ORDER) {
        expect(beats).toContain(beat);
      }
    }
  });

  it('exemplar lessons have ≥10 steps; stub lessons have ≥5', async () => {
    const lessons = await loadAllLessons();
    for (const lesson of lessons) {
      if (lesson.stub === true) {
        expect(lesson.steps.length, `${lesson.id} (stub)`).toBeGreaterThanOrEqual(5);
      } else {
        expect(lesson.steps.length, `${lesson.id} (exemplar)`).toBeGreaterThanOrEqual(10);
      }
    }
  });

  it('catalog metadata matches exported lessons', async () => {
    const lessons = await loadAllLessons();
    const byId = new Map(lessons.map((l) => [l.id, l]));
    expect(new Set(byId.keys())).toEqual(new Set(EXPECTED_LESSON_IDS));
    for (const m of loadAllMetas()) {
      const lesson = byId.get(m.id);
      expect(lesson, `missing lesson for meta ${m.id}`).toBeDefined();
      expect(m.title).toBe(lesson?.title);
      expect(m.minutes).toBe(lesson?.minutes);
      expect(m.difficulty).toBe(lesson?.difficulty);
      expect(m.stub).toBe(lesson?.stub === true);
    }
  });

  it('checkpoint questions are well-formed', async () => {
    const lessons = await loadAllLessons();
    for (const lesson of lessons) {
      const q = lesson.checkpointQuestion;
      expect(q, `${lesson.id}: missing checkpoint question`).toBeDefined();
      expect(q?.options.length).toBeGreaterThanOrEqual(2);
      expect(q?.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q?.correctIndex).toBeLessThan(q?.options.length ?? 0);
      expect(q?.explanation.length ?? '').toBeGreaterThan(0);
    }
  });

  it('negative metric deltas only occur on compaction/cache-save channels', async () => {
    const lessons = await loadAllLessons();
    for (const lesson of lessons) {
      for (const step of lesson.steps) {
        const m = step.metrics ?? {};
        expect(m.toolCalls ?? 0, `${lesson.id}/${step.id} toolCalls`).toBeGreaterThanOrEqual(0);
        expect(m.cacheHits ?? 0, `${lesson.id}/${step.id} cacheHits`).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('track 2 (agents-routing) carries ≥4 lessons; tracks 1 & 3 have stub coverage', async () => {
    const metas = loadAllMetas();
    const track2 = metas.filter((m) =>
      ['tool-loop-deadlock', 'model-router-cascade', 'semantic-cache-hit', 'planner-executor-loops'].includes(m.id),
    );
    expect(track2.length).toBeGreaterThanOrEqual(4);
    expect(metas.filter((m) => ['grounding-citation-contracts'].includes(m.id) && m.stub).length).toBe(1);
    expect(metas.filter((m) => ['eval-regression-gate'].includes(m.id) && m.stub).length).toBe(1);
  });
});
