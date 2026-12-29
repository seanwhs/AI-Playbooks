// Deep linking — §0.5 / §10. URL form: /#/lessons/<id>?step=<n>
// `step` is 1-based and human-facing; index is 0-based internally.
// Conflict rule: URL step wins over localStorage step on load; an out-of-range
// URL step clamps to the final step and raises the §10 toast.

import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from '../lib/toast';

export interface ResolvedStep {
  stepIndex: number;
  clamped: boolean;
}

export function resolveInitialStep(
  rawParam: string | null,
  stepCount: number,
  lastStored: number,
): ResolvedStep {
  if (rawParam !== null && rawParam !== '') {
    const n = Number(rawParam);
    if (Number.isFinite(n) && Math.trunc(n) >= 1 && Math.trunc(n) <= stepCount) {
      return { stepIndex: Math.trunc(n) - 1, clamped: false };
    }
    return { stepIndex: Math.max(0, stepCount - 1), clamped: true };
  }
  const stored = Number.isFinite(lastStored) ? Math.trunc(lastStored) : 0;
  return { stepIndex: Math.max(0, Math.min(stored, stepCount - 1)), clamped: false };
}

/** Keeps ?step= in sync (replaceState semantics — no history spam). */
export function useStepParamSync(stepIndex: number, stepCount: number): void {
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    const desired = String(stepIndex + 1);
    const current = params.get('step');
    if (current === desired) return;
    const next = new URLSearchParams(params);
    next.set('step', desired);
    setParams(next, { replace: true });
  }, [stepIndex, stepCount, params, setParams]);
}

/** Raises the §10 out-of-range toast exactly once per lesson mount. */
export function useClampedStepNotice(clamped: boolean): void {
  useEffect(() => {
    if (clamped) {
      toast('Step out of range — showing final step');
    }
  }, [clamped]);
}
