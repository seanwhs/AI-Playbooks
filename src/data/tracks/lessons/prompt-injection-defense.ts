// PLACEHOLDER: Indirect Prompt Injection & Trust Boundaries - full lesson module pending.
import { edge, node, patch, scene, callout } from '../../scenes/common';
import { source } from '../../sources';
import type { DiagramStep, Lesson, RemovedNodeIdsByStep, SceneBuilder, SceneSpec } from '../../types';

function baseNodes() {
  return [
    node('req', 'message', 'Request', 24, 190, 160, 64, { sublabel: 'inbound', state: 'active' }),
    node('stage', 'tool', 'Pipeline', 300, 180, 220, 84, { sublabel: 'placeholder', state: 'idle' }),
    node('out', 'message', 'Response', 640, 190, 160, 64, { sublabel: 'awaiting', state: 'idle' }),
  ];
}
function baseEdges() {
  return [
    edge('e-req-stage', 'req', 'stage', 'prompt-flow'),
    edge('e-stage-out', 'stage', 'out', 'prompt-flow'),
  ];
}
function sA(): SceneSpec {
  return scene(baseNodes(), patch(baseEdges(), 'e-req-stage', { state: 'active' }), [], callout(40, 356, 'Placeholder scene A.\nTo be authored.', 'info'));
}
function sB(): SceneSpec {
  return scene(
    [
      node('req', 'message', 'Request', 24, 190, 160, 64, { sublabel: 'inbound', state: 'idle' }),
      node('stage', 'tool', 'Pipeline', 300, 180, 220, 84, { sublabel: 'placeholder', state: 'active' }),
      node('out', 'message', 'Response', 640, 190, 160, 64, { sublabel: 'sent', state: 'hit' }),
    ],
    patch(baseEdges(), 'e-stage-out', { state: 'active' }),
    [],
    callout(40, 356, 'Placeholder scene B.\nTo be authored.', 'ok'),
  );
}
export const buildScene: SceneBuilder = (stepIndex: number): SceneSpec => {
  switch (stepIndex) {
    case 0:
      return sA();
    case 1:
      return sA();
    case 2:
      return sA();
    case 3:
      return sA();
    case 4:
      return sB();
    default:
      return sB();
  }
};
export const removedNodeIdsByStep: RemovedNodeIdsByStep = {};
type StepMeta = Omit<DiagramStep, 'scene'>;
const META: StepMeta[] = [
  { id: 'pid-01', beat: 'problem', label: 'Placeholder problem', description: 'Placeholder narration for the problem beat.' },
  { id: 'pid-02', beat: 'problem', label: 'Placeholder problem two', description: 'Placeholder narration for the second problem step.' },
  { id: 'pid-03', beat: 'technique', label: 'Placeholder technique', description: 'Placeholder narration for the technique beat.' },
  { id: 'pid-04', beat: 'insight', label: 'Placeholder insight', description: 'Placeholder narration for the insight beat.' },
  { id: 'pid-05', beat: 'case', label: 'Placeholder case', description: 'Placeholder narration for the case beat.' },
  { id: 'pid-06', beat: 'recap', label: 'Placeholder recap', description: 'Placeholder narration for the recap beat.' },
];
export const lesson: Lesson = {
  id: 'prompt-injection-defense',
  title: 'Indirect Prompt Injection & Trust Boundaries',
  minutes: 14,
  difficulty: 'advanced',
  blurb: 'Placeholder blurb - module pending full authoring.',
  stub: true,
  prereqs: [],
  snippets: {
    'cfg': { lang: 'yaml', title: 'Placeholder config', code: 'placeholder:\n  authored: soon' },
  },
  steps: META.map((meta, i) => ({ ...meta, scene: buildScene(i) })),
  sources: [source('anthropic-context-engineering'), source('owasp-llm-top10')],
  checkpointQuestion: {
    prompt: 'Placeholder checkpoint question?',
    options: ['Placeholder correct', 'Placeholder wrong'],
    correctIndex: 0,
    explanation: 'Placeholder explanation.',
  },
};
