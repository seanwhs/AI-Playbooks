// Monospace live metrics with per-step deltas — §0.1 Telemetry Strip contract.
// Cumulative metrics are the running sum of per-step deltas; latency shows the
// current step's absolute value. Negative deltas occur on compaction /
// cache-save events and are documented in the step description (§9.4).

import { useMemo } from 'react';
import type { DiagramStep, MetricDelta } from '../../data/types';
import { fmtCost, fmtDelta, fmtInt, fmtLatency } from '../../lib/utils';

export interface TelemetryStripProps {
  steps: DiagramStep[];
  stepIndex: number;
}

interface MetricView {
  label: string;
  value: string;
  delta: string;
}

export function TelemetryStrip({ steps, stepIndex }: TelemetryStripProps): React.JSX.Element {
  const metrics = useMemo<MetricView[]>(() => {
    const upto = steps.slice(0, stepIndex + 1);
    const sum: MetricDelta = { tokensIn: 0, toolCalls: 0, cacheHits: 0, retries: 0, estCostUsd: 0, latencyMs: 0 };
    for (const s of upto) {
      sum.tokensIn = (sum.tokensIn ?? 0) + (s.metrics?.tokensIn ?? 0);
      sum.toolCalls = (sum.toolCalls ?? 0) + (s.metrics?.toolCalls ?? 0);
      sum.cacheHits = (sum.cacheHits ?? 0) + (s.metrics?.cacheHits ?? 0);
      sum.retries = (sum.retries ?? 0) + (s.metrics?.retries ?? 0);
      sum.estCostUsd = (sum.estCostUsd ?? 0) + (s.metrics?.estCostUsd ?? 0);
      sum.latencyMs = (sum.latencyMs ?? 0) + (s.metrics?.latencyMs ?? 0);
    }
    const cur = steps[stepIndex]?.metrics ?? {};
    const delta = (v: number | undefined): number => v ?? 0;
    return [
      { label: 'Tokens In', value: fmtInt(Math.round(sum.tokensIn ?? 0)), delta: fmtDelta(delta(cur.tokensIn), fmtInt) },
      { label: 'Tool Calls', value: fmtInt(sum.toolCalls ?? 0), delta: fmtDelta(delta(cur.toolCalls), fmtInt) },
      { label: 'Cache Hits', value: fmtInt(sum.cacheHits ?? 0), delta: fmtDelta(delta(cur.cacheHits), fmtInt) },
      { label: 'Retries', value: fmtInt(sum.retries ?? 0), delta: fmtDelta(delta(cur.retries), fmtInt) },
      { label: 'Est. Cost', value: fmtCost(round3(sum.estCostUsd ?? 0)), delta: fmtDelta(round3(delta(cur.estCostUsd)), fmtCost) },
      { label: 'Latency', value: fmtLatency(roundLatency(steps[stepIndex]?.metrics?.latencyMs ?? 0)), delta: fmtDelta(delta(cur.latencyMs), fmtLatency) },
    ];
  }, [steps, stepIndex]);

  return (
    <div className="flex gap-x-4 gap-y-1.5 overflow-x-auto rounded-lg border border-line bg-surface px-3 py-2" role="group" aria-label="Live metrics">
      {metrics.map((m) => (
        <div key={m.label} className="flex shrink-0 items-baseline gap-1.5 font-mono text-xs">
          <span className="text-[10px] uppercase tracking-wide text-muted">{m.label}</span>
          <span className="font-semibold text-ink">{m.value}</span>
          <span className="text-muted">{m.delta}</span>
        </div>
      ))}
    </div>
  );
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function roundLatency(ms: number): number {
  if (Math.abs(ms) >= 1000) return Math.round(ms / 100) / 10;
  return Math.round(ms);
}
