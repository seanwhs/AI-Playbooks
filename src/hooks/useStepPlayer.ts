// Playback engine — play/pause/step/restart, speed, keyboard shortcuts.
// Keyboard contract (§0.1): Space play/pause · ←/→ step · R restart · Esc close drawer.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type PlaybackSpeed = 0.5 | 1 | 2;

const BASE_INTERVAL_MS = 2600;

export interface StepPlayer {
  stepIndex: number;
  stepCount: number;
  playing: boolean;
  speed: PlaybackSpeed;
  atStart: boolean;
  atEnd: boolean;
  goTo: (index: number) => void;
  next: () => void;
  prev: () => void;
  restart: () => void;
  togglePlay: () => void;
  cycleSpeed: () => void;
}

const SPEEDS: readonly PlaybackSpeed[] = [1, 2, 0.5];

interface Options {
  /** Called when Esc is pressed (e.g. close the code drawer). */
  onEscape?: () => void;
  /** Auto-start playback (used by "Play" CTAs). */
  autoPlay?: boolean;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export function useStepPlayer(stepCount: number, initialStep: number, options: Options = {}): StepPlayer {
  const [stepIndex, setStepIndex] = useState<number>(() => clampIndex(initialStep, stepCount));
  const [playing, setPlaying] = useState<boolean>(options.autoPlay === true);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const onEscapeRef = useRef(options.onEscape);
  onEscapeRef.current = options.onEscape;

  const clampGoTo = useCallback(
    (index: number) => {
      setStepIndex(clampIndex(index, stepCount));
    },
    [stepCount],
  );

  const next = useCallback((): void => {
    setStepIndex((i) => Math.min(i + 1, stepCount - 1));
  }, [stepCount]);

  const prev = useCallback((): void => {
    setStepIndex((i) => Math.max(i - 1, 0));
  }, []);

  const restart = useCallback((): void => {
    setStepIndex(0);
    setPlaying(false);
  }, []);

  const togglePlay = useCallback((): void => {
    setPlaying((p) => !p);
  }, []);

  const cycleSpeed = useCallback((): void => {
    setSpeed((s) => {
      const idx = SPEEDS.indexOf(s);
      return SPEEDS[(idx + 1) % SPEEDS.length] ?? 1;
    });
  }, []);

  // Auto-advance timer.
  useEffect(() => {
    if (!playing) return;
    if (stepIndex >= stepCount - 1) {
      setPlaying(false);
      return;
    }
    const interval = window.setInterval(next, BASE_INTERVAL_MS / speed);
    return () => window.clearInterval(interval);
  }, [playing, speed, stepIndex, stepCount, next]);

  // Global keyboard shortcuts.
  useEffect(() => {
    const handler = (ev: KeyboardEvent): void => {
      if (ev.defaultPrevented) return;
      if (ev.key === 'Escape') {
        onEscapeRef.current?.();
        return;
      }
      const target = ev.target;
      const typing = isTypingTarget(target);
      const onRange = target instanceof HTMLInputElement && target.type === 'range';
      const onActivator =
        target instanceof HTMLElement &&
        (target.tagName === 'BUTTON' || target.tagName === 'A' || target.getAttribute('role') === 'button');
      if (typing) return;
      switch (ev.key) {
        case ' ':
        case 'Spacebar':
          if (onActivator || onRange) return; // let buttons/slider handle Space
          ev.preventDefault();
          togglePlay();
          break;
        case 'ArrowRight':
          if (onRange) return; // native slider behavior already steps
          ev.preventDefault();
          next();
          break;
        case 'ArrowLeft':
          if (onRange) return;
          ev.preventDefault();
          prev();
          break;
        case 'r':
        case 'R':
          if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
          ev.preventDefault();
          restart();
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [next, prev, restart, togglePlay]);

  return useMemo(
    () => ({
      stepIndex,
      stepCount,
      playing,
      speed,
      atStart: stepIndex === 0,
      atEnd: stepIndex === stepCount - 1,
      goTo: clampGoTo,
      next,
      prev,
      restart,
      togglePlay,
      cycleSpeed,
    }),
    [stepIndex, stepCount, playing, speed, clampGoTo, next, prev, restart, togglePlay, cycleSpeed],
  );
}

function clampIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  if (!Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(Math.trunc(index), count - 1));
}
