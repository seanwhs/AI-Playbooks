// Safe localStorage wrapper — Master Prompt v2.0 §10 failure modes.
// Degrades to an in-memory Map when localStorage throws (private mode,
// quota exceeded, disabled) and raises a one-time toast.

import { toast } from './toast';

const MEM = new Map<string, string>();

export type WriteStatus = 'ok' | 'unavailable' | 'quota';

let unavailableAnnounced = false;
let persistentFallback = false;

function getBacking(): Storage | null {
  try {
    const s = window.localStorage;
    s.setItem('aiplaybooks:probe', '1');
    s.removeItem('aiplaybooks:probe');
    return s;
  } catch {
    return null;
  }
}

export function isPersistent(): boolean {
  return !persistentFallback && getBacking() !== null;
}

function announceUnavailable(): void {
  if (unavailableAnnounced) return;
  unavailableAnnounced = true;
  toast("Progress won't persist in this browser.");
}

export function readJson<T>(key: string): T | null {
  const backing = getBacking();
  let raw: string | null = null;
  if (backing === null) {
    persistentFallback = true;
    raw = MEM.get(key) ?? null;
  } else {
    try {
      raw = backing.getItem(key);
    } catch {
      persistentFallback = true;
      raw = MEM.get(key) ?? null;
    }
  }
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): WriteStatus {
  const raw = JSON.stringify(value);
  const backing = getBacking();
  if (backing === null) {
    persistentFallback = true;
    MEM.set(key, raw);
    announceUnavailable();
    return 'unavailable';
  }
  try {
    backing.setItem(key, raw);
    return 'ok';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'QuotaExceededError') return 'quota';
    persistentFallback = true;
    MEM.set(key, raw);
    announceUnavailable();
    return 'unavailable';
  }
}

export function removeItem(key: string): void {
  const backing = getBacking();
  if (backing === null) {
    MEM.delete(key);
    return;
  }
  try {
    backing.removeItem(key);
  } catch {
    MEM.delete(key);
  }
}

export const STORAGE_KEYS = {
  progress: 'aiplaybooks:v1:progress',
  theme: 'aiplaybooks:v1:theme',
} as const;
