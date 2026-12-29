// DiagramPlayer — controls, scrubber, scene, telemetry, and the a11y live
// region announcing every step (§0.1 Player UI contract, §4 Accessibility).

import { useMemo } from 'react';
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import type { Lesson, NodeState } from '../../data/types';
import type { StepPlayer } from '../../hooks/useStepPlayer';
import { cn } from '../../lib/utils';
import { BeatBadge, BeatTrack } from './BeatBadge';
import { SceneRenderer } from './SceneRenderer';
import { TelemetryStrip } from './TelemetryStrip';

const NODE_STATES: { id: NodeState; label: string }[] = [
  { id: 'idle', label: 'idle' },
  { id: 'active', label: 'active' },
  { id: 'mutated', label: 'mutated' },
  { id: 'locked', label: 'pinned' },
  { id: 'conflict', label: 'conflict' },
  { id: 'dead', label: 'evicted' },
  { id: 'hit', label: 'cache hit' },
  { id: 'spill', label: 'overflow' },
];

export interface DiagramPlayerProps {
  lesson: Lesson;
  player: StepPlayer;
}

export function DiagramPlayer({ lesson, player }: DiagramPlayerProps): React.JSX.Element {
  const step = lesson.steps[player.stepIndex];

  const announcement = useMemo(() => {
    if (!step) return '';
    const beat = step.beat.charAt(0).toUpperCase() + step.beat.slice(1);
    const m = step.metrics ?? {};
    const parts: string[] = [];
    if (m.tokensIn) parts.push(`tokens in ${m.tokensIn > 0 ? '+' : ''}${m.tokensIn}`);
    if (m.toolCalls) parts.push(`tool calls +${m.toolCalls}`);
    if (m.cacheHits) parts.push(`cache hits +${m.cacheHits}`);
    if (m.retries) parts.push(`retries +${m.retries}`);
    if (m.estCostUsd) parts.push(`cost ${m.estCostUsd > 0 ? '+' : ''}$${m.estCostUsd.toFixed(3)}`);
    if (m.latencyMs) parts.push(`latency ${m.latencyMs > 0 ? '+' : ''}${m.latencyMs}ms`);
    return `Step ${player.stepIndex + 1} of ${player.stepCount} (${beat}): ${step.label}. ${step.description}${parts.length > 0 ? ` Metrics: ${parts.join(', ')}.` : ''}`;
  }, [step, player.stepIndex, player.stepCount]);

  if (!step) {
    return <div className="rounded-xl border border-line p-6 text-muted">No steps in this lesson.</div>;
  }

  return (
    <section aria-label="Animated diagram lesson player" className="flex flex-col gap-3">
      {/* a11y live region (§4): announces label, description, metric deltas */}
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BeatBadge beat={step.beat} />
          <h2 className="text-sm font-semibold text-ink">
            Step {player.stepIndex + 1}/{player.stepCount} — {step.label}
          </h2>
        </div>
        <p className="font-mono text-[11px] text-muted">
          Space play · ←/→ step · R restart · Esc close pane
        </p>
      </div>

      <BeatTrack lesson={lesson} stepIndex={player.stepIndex} onJump={player.goTo} />

      <div className="flex items-center gap-2">
        <PlayerButton label="Restart (R)" onClick={player.restart}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </PlayerButton>
        <PlayerButton label="Step back (←)" onClick={player.prev} disabled={player.atStart}>
          <SkipBack className="h-4 w-4" aria-hidden="true" />
        </PlayerButton>
        <PlayerButton
          label={player.playing ? 'Pause (Space)' : 'Play (Space)'}
          onClick={player.togglePlay}
          primary
        >
          {player.playing ? (
            <Pause className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4" aria-hidden="true" />
          )}
        </PlayerButton>
        <PlayerButton label="Step forward (→)" onClick={player.next} disabled={player.atEnd}>
          <SkipForward className="h-4 w-4" aria-hidden="true" />
        </PlayerButton>
        <button
          type="button"
          onClick={player.cycleSpeed}
          aria-label={`Playback speed ${player.speed}x — click to change`}
          className="rounded-md border border-line bg-surface px-2.5 py-1.5 font-mono text-xs text-ink hover:border-active"
        >
          {player.speed}×
        </button>
        <div className="ml-2 min-w-0 flex-1">
          <input
            type="range"
            min={0}
            max={player.stepCount - 1}
            step={1}
            value={player.stepIndex}
            onChange={(e) => player.goTo(Number(e.target.value))}
            aria-label="Timeline scrubber"
            aria-valuetext={`Step ${player.stepIndex + 1} of ${player.stepCount}: ${step.label}`}
            className="w-full accent-[var(--c-active)]"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-canvas">
        <SceneRenderer
          key={lesson.id}
          spec={step.scene}
          title={`${lesson.title} — step ${player.stepIndex + 1}: ${step.label}`}
          description={step.description}
        />
      </div>

      <TelemetryStrip steps={lesson.steps} stepIndex={player.stepIndex} />

      <div className="flex flex-wrap gap-x-3 gap-y-1" aria-label="Node state legend" role="list">
        {NODE_STATES.map((s) => (
          <span key={s.id} role="listitem" className="flex items-center gap-1.5 font-mono text-[10px] text-muted">
            <LegendDot state={s.id} />
            {s.label}
          </span>
        ))}
      </div>
    </section>
  );
}

function PlayerButton({
  label,
  onClick,
  disabled,
  primary,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean | undefined;
  primary?: boolean | undefined;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        'rounded-md border p-2 transition-colors',
        primary ? 'border-active bg-active/10 text-active' : 'border-line bg-surface text-muted hover:text-ink',
        disabled === true && 'cursor-not-allowed opacity-40',
      )}
    >
      {children}
    </button>
  );
}

function LegendDot({ state }: { state: NodeState }): React.JSX.Element {
  const color: Record<NodeState, string> = {
    idle: 'var(--c-border-strong)',
    active: 'var(--c-active)',
    mutated: 'var(--c-conflict)',
    locked: 'var(--c-active)',
    conflict: 'var(--c-conflict)',
    dead: 'var(--c-dead)',
    hit: 'var(--c-ok)',
    spill: 'var(--c-error)',
  };
  return (
    <span
      aria-hidden="true"
      className="inline-block h-2.5 w-2.5 rounded-full"
      style={{ backgroundColor: color[state], outline: state === 'locked' || state === 'dead' ? `1px dashed ${color[state]}` : undefined, outlineOffset: 1 }}
    />
  );
}
