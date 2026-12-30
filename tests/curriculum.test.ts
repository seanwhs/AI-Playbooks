// Gate V11 — v1.1 curriculum completeness and content hygiene:
// lesson id <-> filename parity, step-id numbering, prereq soundness,
// registry liveness (no dead sources), ASCII hygiene in PDF-exported data,
// and deep-link-safe catalog metadata.

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { allLessonMetas, lessonLoaders, tracks } from '../src/data/tracks';
import { SOURCE_REGISTRY } from '../src/data/sources';
import { playbooks } from '../src/data/industries';
import { areas, useCases } from '../src/data/usecases';
import { depth } from '../src/data/depth';
import { practice } from '../src/data/practice';
import { GLOSSARY } from '../src/data/glossary';
import { TRIAGE } from '../src/data/triage';
import { CHOICE_RULES, WORKFLOW_PATTERNS } from '../src/data/modes';
import { loadAllLessons, loadAllMetas } from './catalog';

const LESSON_DIR = join(process.cwd(), 'src/data/tracks/lessons');

describe('Gate V11: curriculum completeness & content hygiene', () => {
  it('lesson ids match filenames and loader keys', async () => {
    const files = readdirSync(LESSON_DIR)
      .filter((f) => f.endsWith('.ts'))
      .map((f) => f.replace(/\.ts$/, ''));
    expect(new Set(files)).toEqual(new Set(Object.keys(lessonLoaders)));
    const lessons = await loadAllLessons();
    for (const lesson of lessons) {
      expect(files).toContain(lesson.id);
    }
  });

  it('step ids use a stable prefix and sequential numbering', async () => {
    const lessons = await loadAllLessons();
    for (const lesson of lessons) {
      const prefixes = new Set(lesson.steps.map((s) => s.id.split('-')[0] ?? ''));
      expect(prefixes.size, `${lesson.id}: mixed step-id prefixes`).toBe(1);
      const prefix = [...prefixes][0] ?? '';
      expect(prefix.length, `${lesson.id}: step prefix too short`).toBeGreaterThan(1);
      lesson.steps.forEach((step, i) => {
        const n = Number.parseInt(step.id.split('-')[1] ?? '', 10);
        expect(n, `${lesson.id}: non-numeric step id ${step.id}`).toBe(i + 1);
      });
    }
  });

  it('no lesson is shipped as a stub and all have blurbs + prereq soundness', async () => {
    const metas = loadAllMetas();
    expect(metas.every((m) => m.stub === false)).toBe(true);
    const ids = new Set(metas.map((m) => m.id));
    const lessons = await loadAllLessons();
    for (const lesson of lessons) {
      expect((lesson.blurb ?? '').length, `${lesson.id}: blurb missing`).toBeGreaterThan(20);
      for (const pre of lesson.prereqs ?? []) {
        expect(ids.has(pre), `${lesson.id}: unknown prereq ${pre}`).toBe(true);
        expect(pre, `${lesson.id}: self prereq`).not.toBe(lesson.id);
      }
    }
  });

  it('every registry source is cited by at least one lesson (no dead entries)', async () => {
    const lessons = await loadAllLessons();
    const cited = new Set(lessons.flatMap((l) => l.sources.map((s) => s.id)));
    const orphans = SOURCE_REGISTRY.filter((s) => !cited.has(s.id)).map((s) => s.id);
    expect(orphans, 'unused registry sources — cite or remove').toEqual([]);
  });

  it('source ids referenced by glossary, triage, and modes all exist', () => {
    const registry = new Set(SOURCE_REGISTRY.map((s) => s.id));
    const lessonIds = new Set(allLessonMetas().map((m) => m.id));
    for (const t of GLOSSARY) {
      for (const s of t.sourceIds) expect(registry.has(s), `glossary:${t.id}`).toBe(true);
      for (const l of t.lessonIds) expect(lessonIds.has(l), `glossary:${t.id}`).toBe(true);
    }
    for (const p of TRIAGE) {
      for (const s of p.sourceIds) expect(registry.has(s), `triage:${p.id}`).toBe(true);
      for (const l of p.lessonIds) expect(lessonIds.has(l), `triage:${p.id}`).toBe(true);
    }
    for (const w of WORKFLOW_PATTERNS) {
      for (const s of w.sourceIds) expect(registry.has(s), `modes:${w.name}`).toBe(true);
      expect(lessonIds.has(w.lessonId), `modes:${w.name}`).toBe(true);
    }
    expect(CHOICE_RULES.length).toBeGreaterThanOrEqual(6);
    for (const r of CHOICE_RULES) {
      expect(r.concern.length).toBeGreaterThan(0);
      expect(r.pick.length).toBeGreaterThan(0);
      expect(r.why.length).toBeGreaterThan(10);
    }
  });

  it('business data stays plain ASCII (PDF writer constraint)', () => {
    for (const file of ['industries.ts', 'usecases.ts', 'depth.ts', 'practice.ts']) {
      const text = readFileSync(join(process.cwd(), 'src/data', file), 'utf8');
      expect([...text].some((c) => c.codePointAt(0)! > 127), `${file} contains non-ASCII`).toBe(false);
    }
  });

  it('business layer: 16 playbooks have use cases, depth rows, and practice sets', () => {
    expect(playbooks.length).toBeGreaterThanOrEqual(16);
    const areaKeys = new Set(Object.keys(areas));
    expect(areaKeys.size).toBeGreaterThanOrEqual(playbooks.length);
    for (const p of playbooks) {
      expect(areaKeys.has(p.id), `area key missing for ${p.id}`).toBe(true);
      expect(depth[p.id]?.length, `${p.id}: depth rows`).toBe(8);
      const pd = practice[p.id];
      expect(pd, `${p.id}: missing practice`).toBeDefined();
      expect(pd?.quiz.length ?? 0).toBeGreaterThanOrEqual(2);
    }
    for (const u of useCases) expect(areaKeys.has(u.area), `orphan use case ${u.name}`).toBe(true);
  });

  it('track topology: 4 tracks with well-formed ids', () => {
    expect(tracks.map((t) => t.id)).toEqual(['context-retrieval', 'agents-routing', 'evals-reliability', 'safety-guardrails']);
    for (const t of tracks) {
      expect(t.courses.length).toBeGreaterThanOrEqual(1);
      for (const c of t.courses) {
        expect(c.chapters.length).toBeGreaterThanOrEqual(1);
        for (const ch of c.chapters) expect(ch.lessons.length).toBeGreaterThanOrEqual(1);
      }
    }
  });
});
