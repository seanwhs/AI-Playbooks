// Pure SVG renderer for SceneSpec — §2 (Diagrams: Pure SVG + React state machine).
// Nodes/edges/tokens keyed by stable ids; CSS transitions on transform/opacity
// make elements glide between coordinates. Pan/zoom controls for dense scenes.
// Dev builds run scene invariant checks (§3.1) via assertSceneInDev.

import { useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import type { Callout, SceneEdge, SceneNode, SceneSpec, SceneToken } from '../../data/types';
import {
  MOTION,
  edgeColorVar,
  edgeDash,
  isDashedState,
  nodeFillVar,
  nodeStrokeVar,
  toneVar,
  tokenColorVar,
} from '../../data/designTokens';
import { usePrefersReducedMotion } from '../../lib/motion';
import { assertSceneInDev } from '../../lib/sceneValidate';

export interface SceneRendererProps {
  spec: SceneSpec;
  title: string;
  description?: string | undefined;
}

interface Viewport {
  scale: number;
  tx: number;
  ty: number;
}

const INITIAL_VIEWPORT: Viewport = { scale: 1, tx: 0, ty: 0 };

const EDGE_STATES = ['idle', 'active', 'conflict', 'dashed'] as const;

/** Point on the rect border toward (tx,ty), from rect center. Pure geometry. */
function clipToRect(
  cx: number,
  cy: number,
  w: number,
  h: number,
  tx: number,
  ty: number,
): [number, number] {
  const dx = tx - cx;
  const dy = ty - cy;
  if (dx === 0 && dy === 0) return [cx, cy];
  const sx = dx === 0 ? Number.POSITIVE_INFINITY : w / 2 / Math.abs(dx);
  const sy = dy === 0 ? Number.POSITIVE_INFINITY : h / 2 / Math.abs(dy);
  const s = Math.min(sx, sy);
  return [cx + dx * s, cy + dy * s];
}

const CELL_H = 26;
const CELL_GAP = 2;
const CELL_TOP = 44;

function maxCells(height: number): number {
  return Math.max(0, Math.floor((height - CELL_TOP - 8) / (CELL_H + CELL_GAP)));
}

export function SceneRenderer({ spec, title, description }: SceneRendererProps): React.JSX.Element {
  const reduced = usePrefersReducedMotion();
  const [viewport, setViewport] = useState<Viewport>(INITIAL_VIEWPORT);
  const dragRef = useRef<{ startX: number; startY: number; tx: number; ty: number } | null>(null);

  // Dev-only invariant gate (§3.1 / §10). Throws → route error boundary.
  // (Full I1–I6 sweep incl. cross-step persistence runs in tests/scene-invariants.)
  useMemo(() => {
    assertSceneInDev(spec);
    return null;
  }, [spec]);

  const [vw, vh] = spec.viewBox;
  const motion = reduced ? 'none' : MOTION;
  const nodeById = useMemo(() => new Map(spec.nodes.map((n) => [n.id, n])), [spec]);

  const zoom = (factor: number): void => {
    setViewport((v) => {
      const scale = Math.min(2.5, Math.max(0.6, v.scale * factor));
      return { ...v, scale };
    });
  };

  const reset = (): void => setViewport(INITIAL_VIEWPORT);

  const onPointerDown = (ev: ReactPointerEvent<SVGSVGElement>): void => {
    if (ev.button !== 0) return;
    dragRef.current = { startX: ev.clientX, startY: ev.clientY, tx: viewport.tx, ty: viewport.ty };
    (ev.target as Element).setPointerCapture?.(ev.pointerId);
  };

  const onPointerMove = (ev: ReactPointerEvent<SVGSVGElement>): void => {
    const drag = dragRef.current;
    if (!drag) return;
    setViewport((v) => ({ ...v, tx: drag.tx + (ev.clientX - drag.startX), ty: drag.ty + (ev.clientY - drag.startY) }));
  };

  const onPointerUp = (): void => {
    dragRef.current = null;
  };

  const onKeyDown = (ev: ReactKeyboardEvent<SVGSVGElement>): void => {
    if (ev.key === '0' && (ev.ctrlKey || ev.metaKey)) {
      ev.preventDefault();
      reset();
    }
  };

  return (
    <div className="relative">
      <div className="absolute right-2 top-2 z-10 flex gap-1">
        <ZoomButton label="Zoom in" onClick={() => zoom(1.2)}>
          <ZoomIn className="h-4 w-4" aria-hidden="true" />
        </ZoomButton>
        <ZoomButton label="Zoom out" onClick={() => zoom(1 / 1.2)}>
          <ZoomOut className="h-4 w-4" aria-hidden="true" />
        </ZoomButton>
        <ZoomButton label="Reset pan and zoom" onClick={reset}>
          <Maximize2 className="h-4 w-4" aria-hidden="true" />
        </ZoomButton>
      </div>
      <svg
        viewBox={`0 0 ${vw} ${vh}`}
        role="img"
        aria-label={title}
        className="h-auto w-full cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        onKeyDown={onKeyDown}
        tabIndex={0}
      >
        <title>{title}</title>
        {description !== undefined && <desc>{description}</desc>}
        <defs>
          {EDGE_STATES.map((s) => (
            <marker key={s} id={`ap-${s}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill={edgeColorVar(s)} />
            </marker>
          ))}
        </defs>
        <g
          style={{
            transform: `translate(${viewport.tx}px, ${viewport.ty}px) scale(${viewport.scale})`,
            transformOrigin: '0 0',
            transition: motion,
          }}
        >
          {spec.edges.map((e) => (
            <Edge key={e.id} edge={e} nodeById={nodeById} reduced={reduced} />
          ))}
          {spec.nodes.map((n) => (
            <Node key={n.id} node={n} motion={motion} reduced={reduced} />
          ))}
          {(spec.tokens ?? []).map((t) => (
            <Token key={t.id} token={t} motion={motion} />
          ))}
          {spec.callout !== undefined && <CalloutBox callout={spec.callout} />}
        </g>
      </svg>
    </div>
  );
}

function ZoomButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }): React.JSX.Element {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="rounded-md border border-line bg-surface p-1.5 text-muted hover:text-ink"
    >
      {children}
    </button>
  );
}

function Edge({
  edge: e,
  nodeById,
  reduced,
}: {
  edge: SceneEdge;
  nodeById: Map<string, SceneNode>;
  reduced: boolean;
}): React.JSX.Element | null {
  const from = nodeById.get(e.from);
  const to = nodeById.get(e.to);
  if (!from || !to) return null;
  const [x1, y1] = clipToRect(from.x + from.width / 2, from.y + from.height / 2, from.width, from.height, to.x + to.width / 2, to.y + to.height / 2);
  const [x2, y2] = clipToRect(to.x + to.width / 2, to.y + to.height / 2, to.width, to.height, from.x + from.width / 2, from.y + from.height / 2);
  const state = e.state ?? 'idle';
  const color = edgeColorVar(state);
  const dash = edgeDash(state, e.kind);
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const labelW = e.label !== undefined ? e.label.length * 6.2 + 12 : 0;
  const opacity = state === 'dashed' ? 0.55 : 1;
  return (
    <g data-edge-id={e.id} style={{ transition: reduced ? 'none' : MOTION }}>
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={color}
        strokeWidth={state === 'active' ? 2.2 : 1.5}
        strokeDasharray={dash}
        markerEnd={`url(#ap-${state})`}
        opacity={opacity}
      />
      {e.label !== undefined && (
        <g style={{ transition: reduced ? 'none' : MOTION }}>
          <rect x={mx - labelW / 2} y={my - 9} width={labelW} height={18} rx={4} fill="var(--c-surface)" stroke="var(--c-line)" />
          <text x={mx} y={my + 3.5} textAnchor="middle" fontSize={10} fontFamily="ui-monospace, monospace" fill="var(--c-muted)">
            {e.label}
          </text>
        </g>
      )}
    </g>
  );
}

function Node({
  node: n,
  motion,
  reduced,
}: {
  node: SceneNode;
  motion: string;
  reduced: boolean;
}): React.JSX.Element {
  const stroke = nodeStrokeVar(n.state);
  const dashed = isDashedState(n.state);
  const cap = maxCells(n.height);
  const cells = (n.cells ?? []).slice(0, cap);
  const hidden = Math.max(0, (n.cells ?? []).length - cells.length);
  return (
    <g data-node-id={n.id} style={{ transform: `translate(${n.x}px, ${n.y}px)`, transition: motion }} opacity={n.state === 'dead' ? 0.75 : 1}>
      <rect
        width={n.width}
        height={n.height}
        rx={10}
        fill="var(--c-surface)"
        stroke={stroke}
        strokeWidth={n.state === undefined || n.state === 'idle' ? 1.5 : 2}
        strokeDasharray={dashed ? '6 3' : undefined}
      />
      <text x={14} y={22} fontSize={13} fontWeight={600} fill="var(--c-ink)">
        {n.label}
      </text>
      {n.sublabel !== undefined && (
        <text x={14} y={38} fontSize={11} fontFamily="ui-monospace, monospace" fill="var(--c-muted)">
          {n.sublabel}
        </text>
      )}
      {cells.map((c, i) => {
        const y = CELL_TOP + i * (CELL_H + CELL_GAP);
        const fill = nodeFillVar(c.state);
        return (
          <g key={c.key} style={{ transition: reduced ? 'none' : MOTION }}>
            <rect x={12} y={y} width={n.width - 24} height={CELL_H} rx={5} fill={fill} fillOpacity={c.state === undefined || c.state === 'idle' ? 0.08 : 0.16} stroke={fill} strokeOpacity={c.state === undefined || c.state === 'idle' ? 0.25 : 0.6} />
            <text x={20} y={y + 16.5} fontSize={11} fontFamily="ui-monospace, monospace" fill="var(--c-ink)">
              {c.key}
            </text>
            {c.val !== undefined && (
              <text x={n.width - 20} y={y + 16.5} textAnchor="end" fontSize={10.5} fontFamily="ui-monospace, monospace" fill="var(--c-muted)">
                {c.val}
              </text>
            )}
          </g>
        );
      })}
      {hidden > 0 && (
        <text x={14} y={n.height - 10} fontSize={10} fontFamily="ui-monospace, monospace" fill="var(--c-muted)">
          +{hidden} more
        </text>
      )}
    </g>
  );
}

function Token({ token: t, motion }: { token: SceneToken; motion: string }): React.JSX.Element {
  const color = tokenColorVar(t.kind);
  const w = t.label.length * 6.4 + 18;
  const opacity = t.state === 'blocked' ? 0.45 : 1;
  return (
    <g data-token-id={t.id} style={{ transform: `translate(${t.x}px, ${t.y}px)`, transition: motion }} opacity={opacity}>
      <rect width={w} height={22} rx={11} fill="var(--c-surface)" stroke={color} strokeWidth={1.6} strokeDasharray={t.state === 'blocked' ? '4 3' : undefined} />
      <circle cx={11} cy={11} r={3.5} fill={color} />
      <text x={20} y={15} fontSize={10.5} fontFamily="ui-monospace, monospace" fill="var(--c-ink)">
        {t.label}
      </text>
    </g>
  );
}

function CalloutBox({ callout: c }: { callout: Callout }): React.JSX.Element {
  const lines = c.text.split('\n');
  const width = Math.min(500, Math.max(...lines.map((l) => l.length)) * 7 + 26);
  const height = lines.length * 17 + 18;
  const color = toneVar(c.tone);
  return (
    <g data-callout style={{ transform: `translate(${c.x}px, ${c.y}px)` }}>
      <rect width={width} height={height} rx={8} fill={color} fillOpacity={0.1} stroke={color} strokeOpacity={0.7} />
      <rect width={4} height={height} rx={2} fill={color} />
      {lines.map((line, i) => (
        <text key={i} x={16} y={24 + i * 17} fontSize={12.5} fill="var(--c-ink)">
          {line}
        </text>
      ))}
    </g>
  );
}
