// SceneSpec DSL & curriculum model — Master Prompt v2.0 §3.
// All optional fields are widened with `| undefined` so that
// `exactOptionalPropertyTypes` permits explicit undefined assignment
// in builder code without conditional-spread noise.

export type Beat = 'problem' | 'technique' | 'insight' | 'case' | 'recap';
export type RuntimeId = 'hosted-api' | 'open-weights' | 'agent-runtime';
export type TrackId =
  | 'context-retrieval'
  | 'agents-routing'
  | 'evals-reliability'
  | 'safety-guardrails';

export const BEAT_ORDER: readonly Beat[] = ['problem', 'technique', 'insight', 'case', 'recap'] as const;

export const BEAT_LABELS: Record<Beat, string> = {
  problem: 'Problem',
  technique: 'Technique',
  insight: 'Insight',
  case: 'Case',
  recap: 'Recap',
};

export type NodeState =
  | 'idle'
  | 'active'
  | 'mutated'
  | 'locked'
  | 'conflict'
  | 'dead'
  | 'hit'
  | 'spill';

export interface SceneCell {
  key: string;
  val?: string | undefined;
  state?: NodeState | undefined;
}

export interface SceneNode {
  id: string; // Stable across steps to enable CSS glide transitions
  kind:
    | 'context-window'
    | 'chunk'
    | 'message'
    | 'router'
    | 'tool'
    | 'retriever'
    | 'cache'
    | 'judge'
    | 'checkpoint';
  label: string;
  sublabel?: string | undefined; // e.g. "8.2k / 32k tok" or "sim: 0.91"
  x: number;
  y: number;
  width: number;
  height: number;
  state?: NodeState | undefined;
  cells?: SceneCell[] | undefined;
}

export interface SceneEdge {
  id: string;
  from: string; // SceneNode.id
  to: string; // SceneNode.id
  kind: 'prompt-flow' | 'retrieval' | 'tool-call' | 'fallback' | 'checkpoint' | 'citation';
  label?: string | undefined;
  state?: 'idle' | 'active' | 'conflict' | 'dashed' | undefined;
}

export interface SceneToken {
  id: string; // Moving marker (e.g. query, tool payload, citation, retry)
  label: string;
  x: number;
  y: number;
  kind: 'query' | 'read' | 'write' | 'tool-req' | 'flush';
  state?: 'moving' | 'waiting' | 'blocked' | 'done' | undefined;
}

export interface Callout {
  x: number;
  y: number;
  text: string; // Lines separated by \n
  tone: 'info' | 'warn' | 'error' | 'ok';
}

export interface SceneSpec {
  viewBox: [number, number]; // e.g. [960, 460]
  nodes: SceneNode[];
  edges: SceneEdge[];
  tokens?: SceneToken[] | undefined;
  callout?: Callout | undefined;
}

export interface MetricDelta {
  tokensIn?: number | undefined;
  toolCalls?: number | undefined;
  cacheHits?: number | undefined;
  retries?: number | undefined;
  estCostUsd?: number | undefined;
  latencyMs?: number | undefined;
}

export const METRIC_KEYS = [
  'tokensIn',
  'toolCalls',
  'cacheHits',
  'retries',
  'estCostUsd',
  'latencyMs',
] as const satisfies readonly (keyof MetricDelta)[];

// Addition (V7 contract): every runtime note cites the primary source that
// grounds its claim; the runtime coverage lives on SourceLink.scope.
export interface RuntimeNote {
  runtime: RuntimeId;
  summary: string;
  diffDetail?: string | undefined;
  sourceId: string;
}

export interface DiagramStep {
  id: string;
  beat: Beat;
  label: string; // Short header
  description: string; // Screen-reader + prose narration
  codeRef?: { snippetId: string; highlightLines: number[] } | undefined;
  metrics?: MetricDelta | undefined; // Delta telemetry shown in TelemetryStrip
  runtimeNotes?: RuntimeNote[] | undefined;
  scene: SceneSpec;
}

export interface SourceLink {
  id: string;
  title: string;
  authorOrOrg: string;
  url: string;
  sectionOrDoc?: string | undefined;
  accessedAt: string; // ISO date YYYY-MM-DD
  scope: RuntimeId[]; // Addition (V7): which runtimes this source grounds
}

export interface CheckpointQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface Lesson {
  id: string;
  title: string;
  minutes: number;
  difficulty: 'foundational' | 'intermediate' | 'advanced';
  blurb?: string | undefined;
  stub?: boolean | undefined; // Explicitly-marked scaffold lesson (§7.2)
  prereqs?: string[] | undefined;
  snippets: Record<string, { lang: 'json' | 'yaml' | 'text'; title: string; code: string }>;
  steps: DiagramStep[];
  sources: SourceLink[];
  checkpointQuestion?: CheckpointQuestion | undefined;
}

// Catalog metadata is lazy-hydrated (§2.1); full Lesson objects load per route chunk.
export interface LessonMeta {
  id: string;
  title: string;
  minutes: number;
  difficulty: Lesson['difficulty'];
  blurb: string;
  stub: boolean;
}

export interface Chapter {
  id: string;
  title: string;
  lessons: LessonMeta[];
}

export interface Course {
  id: string;
  title: string;
  blurb: string;
  chapters: Chapter[];
}

export interface Track {
  id: TrackId;
  title: string;
  summary: string;
  courses: Course[];
}

// §4.3 — every scene builder is a pure function of the step index.
export type SceneBuilder = (stepIndex: number) => SceneSpec;

// Lazy-hydration contract (§2.1): a loader resolves one full Lesson chunk.
export type LessonLoader = () => Promise<{ lesson: Lesson }>;

// §9.3 builder metadata: node ids that a given step intentionally removes
// (structural transition). Empty for all shipped lessons.
export type RemovedNodeIdsByStep = Record<number, string[]>;
