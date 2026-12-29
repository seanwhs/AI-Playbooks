// Versioned localStorage progress & preferences — §0.5.
// Key: aiplaybooks:v1:progress. Storage failure degrades to in-memory state
// with a one-time toast (lib/storage.ts); quota pressure evicts the oldest
// non-bookmarked lesson entry and retries once.

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { isPersistent, readJson, STORAGE_KEYS, writeJson } from '../lib/storage';
import { toast } from '../lib/toast';
import type { RuntimeId } from '../data/types';

export type LensFilter = RuntimeId | 'all';

export interface LessonProgress {
  lastStep: number;
  completed?: boolean | undefined;
  completedAt?: string | undefined;
  updatedAt?: string | undefined;
  bookmarked?: boolean | undefined;
}

interface ProgressV1 {
  version: 1;
  lessons: Record<string, LessonProgress>;
  lens: LensFilter;
}

const EMPTY: ProgressV1 = { version: 1, lessons: {}, lens: 'all' };

function load(): ProgressV1 {
  const parsed = readJson<Partial<ProgressV1>>(STORAGE_KEYS.progress);
  if (!parsed || parsed.version !== 1) return EMPTY;
  return {
    version: 1,
    lessons: parsed.lessons ?? {},
    lens: parsed.lens ?? 'all',
  };
}

export interface ProgressApi {
  lessons: Record<string, LessonProgress>;
  lens: LensFilter;
  persistent: boolean;
  getLesson: (id: string) => LessonProgress | undefined;
  setLastStep: (id: string, stepIndex: number) => void;
  complete: (id: string, stepCount: number) => void;
  toggleBookmark: (id: string) => void;
  resetLesson: (id: string) => void;
  setLens: (lens: LensFilter) => void;
}

const ProgressContext = createContext<ProgressApi | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [state, setState] = useState<ProgressV1>(load);

  const persist = useCallback((next: ProgressV1): void => {
    const status = writeJson(STORAGE_KEYS.progress, next);
    if (status === 'quota') {
      // Evict the oldest non-bookmarked entry, then retry once.
      const entries = Object.entries(next.lessons).filter(([, v]) => v.bookmarked !== true);
      entries.sort((a, b) => (a[1].updatedAt ?? '').localeCompare(b[1].updatedAt ?? ''));
      const oldest = entries[0];
      if (oldest) {
        const evicted: ProgressV1 = {
          ...next,
          lessons: Object.fromEntries(Object.entries(next.lessons).filter(([k]) => k !== oldest[0])),
        };
        const retry = writeJson(STORAGE_KEYS.progress, evicted);
        if (retry === 'ok') {
          setState(evicted);
          toast('Storage full — dropped oldest progress.');
        }
      }
    }
  }, []);

  const updateLesson = useCallback(
    (id: string, patchFn: (prev: LessonProgress | undefined) => LessonProgress): void => {
      setState((prev) => {
        const now = new Date().toISOString();
        const existing = prev.lessons[id];
        const nextLesson = { ...patchFn(existing), updatedAt: now };
        // Bail out when nothing observable changed — prevents update loops
        // when effects call setLastStep on every render pass.
        if (
          existing !== undefined &&
          existing.lastStep === nextLesson.lastStep &&
          existing.completed === nextLesson.completed &&
          existing.completedAt === nextLesson.completedAt &&
          existing.bookmarked === nextLesson.bookmarked
        ) {
          return prev;
        }
        const next: ProgressV1 = { ...prev, lessons: { ...prev.lessons, [id]: nextLesson } };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const getLesson = useCallback(
    (id: string): LessonProgress | undefined => state.lessons[id],
    [state.lessons],
  );

  const setLastStep = useCallback(
    (id: string, stepIndex: number): void => {
      updateLesson(id, (prev) => ({ lastStep: Math.max(0, Math.trunc(stepIndex)), completed: prev?.completed, completedAt: prev?.completedAt, bookmarked: prev?.bookmarked }));
    },
    [updateLesson],
  );

  const complete = useCallback(
    (id: string, _stepCount: number): void => {
      updateLesson(id, (prev) => ({
        lastStep: prev?.lastStep ?? 0,
        completed: true,
        completedAt: new Date().toISOString(),
        bookmarked: prev?.bookmarked,
      }));
    },
    [updateLesson],
  );

  const toggleBookmark = useCallback(
    (id: string): void => {
      updateLesson(id, (prev) => ({
        lastStep: prev?.lastStep ?? 0,
        completed: prev?.completed,
        completedAt: prev?.completedAt,
        bookmarked: prev?.bookmarked !== true,
      }));
    },
    [updateLesson],
  );

  const resetLesson = useCallback(
    (id: string): void => {
      setState((prev) => {
        const lessons = { ...prev.lessons };
        delete lessons[id];
        const next: ProgressV1 = { ...prev, lessons };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const setLens = useCallback(
    (lens: LensFilter): void => {
      setState((prev) => {
        const next: ProgressV1 = { ...prev, lens };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const api = useMemo<ProgressApi>(
    () => ({
      lessons: state.lessons,
      lens: state.lens,
      persistent: isPersistent(),
      getLesson,
      setLastStep,
      complete,
      toggleBookmark,
      resetLesson,
      setLens,
    }),
    [state, getLesson, setLastStep, complete, toggleBookmark, resetLesson, setLens],
  );

  return <ProgressContext.Provider value={api}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressApi {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used within ProgressProvider');
  return ctx;
}
