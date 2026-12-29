// Gate V5 — accessibility: axe on LessonView (DiagramPlayer + pane + sources)
// and on the recap state (CheckpointCard). jsdom cannot compute contrast, and
// the app renders inside a single hash route (no landmarks-by-region), so
// those rules are disabled; everything else must be clean of critical/serious
// violations.

import axe from 'axe-core';
import { fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { loadLesson } from './catalog';
import { LessonView } from '../src/components/features/LessonView';
import { ProgressProvider } from '../src/hooks/useProgress';

const AXE_OPTIONS = {
  rules: {
    'color-contrast': { enabled: false },
    region: { enabled: false },
  },
} as const;

async function expectNoSeriousViolations(container: HTMLElement, label: string): Promise<void> {
  const result = await axe.run(container, AXE_OPTIONS);
  const serious = result.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  );
  expect(
    serious.map((v) => `${v.id}: ${v.nodes.length} nodes`),
    `${label} has a11y violations`,
  ).toEqual([]);
}

describe('Gate V5: accessibility', () => {
  it('LessonView (player, narration, runtime lens, sources) is clean', async () => {
    const lesson = await loadLesson('context-compaction');
    const { container, unmount } = render(
      <MemoryRouter initialEntries={['/lessons/context-compaction']}>
        <ProgressProvider>
          <LessonView lesson={lesson} />
        </ProgressProvider>
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(container.querySelector('[data-node-id="ctx-main"]')).not.toBeNull();
    });
    await expectNoSeriousViolations(container, 'LessonView step 1');
    unmount();
  }, 30000);

  it('recap state (CheckpointCard quiz) is clean', async () => {
    const lesson = await loadLesson('tool-loop-deadlock');
    const { container, unmount } = render(
      <MemoryRouter initialEntries={['/lessons/tool-loop-deadlock']}>
        <ProgressProvider>
          <LessonView lesson={lesson} />
        </ProgressProvider>
      </MemoryRouter>,
    );
    // Step to the end so the checkpoint card mounts.
    const next = container.querySelector('button[aria-label="Step forward (→)"]') as HTMLButtonElement | null;
    expect(next).not.toBeNull();
    for (let i = 0; i < lesson.steps.length - 1; i++) {
      if (next !== null) fireEvent.click(next);
    }
    await waitFor(() => {
      expect(container.querySelector('#checkpoint-heading')).not.toBeNull();
    });
    await expectNoSeriousViolations(container, 'LessonView recap');
    unmount();
  }, 30000);
});
