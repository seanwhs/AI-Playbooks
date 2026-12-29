import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** 1,240 → "1,240" (fixed en-US formatting; no locale-dependent lookups). */
export function fmtInt(n: number): string {
  return n.toLocaleString('en-US');
}

/** 0.042 → "$0.042" */
export function fmtCost(n: number): string {
  return `$${n.toFixed(3)}`;
}

/** 980 → "980ms"; 1400 → "1.4s" */
export function fmtLatency(ms: number): string {
  if (Math.abs(ms) >= 1000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.round(ms)}ms`;
}

/** Delta fragment: (+2,100) / (−$0.009) / (+0). */
export function fmtDelta(value: number, fmt: (n: number) => string): string {
  const sign = value > 0 ? '+' : value < 0 ? '-' : '+';
  return `(${sign}${fmt(Math.abs(value))})`;
}

/** Stable non-crypto digest for human-readable error IDs. */
export function shortHash(input: string): string {
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = ((h << 5) + h + input.charCodeAt(i)) | 0;
  }
  return (h >>> 0).toString(36);
}
