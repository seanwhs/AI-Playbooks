// CodeSyncPane — Shiki-highlighted prompts/schemas/traces synced to the active
// step (§0.7). Lazy-loads Shiki; on load failure degrades to plain monospace
// with a notice (§10). Non-highlighted lines are dimmed; the first highlighted
// line scrolls into view.

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Lesson } from '../../data/types';

interface ShikiResult {
  html: string;
  lines: number;
  shiki: boolean;
}

let highlighterPromise: Promise<((code: string, lang: string, dark: boolean) => string)> | null = null;

function loadShiki(): Promise<(code: string, lang: string, dark: boolean) => string> {
  if (highlighterPromise === null) {
    highlighterPromise = import('shiki')
      .then(async (shiki) => {
        const highlighter = await shiki.createHighlighter({
          themes: ['github-light', 'github-dark'],
          langs: ['json', 'yaml', 'text'],
        });
        return (code: string, lang: string, dark: boolean): string =>
          highlighter.codeToHtml(code, {
            lang: lang === 'text' ? 'text' : lang,
            theme: dark ? 'github-dark' : 'github-light',
          });
      })
      .catch(() => {
        highlighterPromise = null;
        throw new Error('shiki-unavailable');
      });
  }
  return highlighterPromise;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export interface CodeSyncPaneProps {
  lesson: Lesson;
  stepIndex: number;
  dark: boolean;
}

export function CodeSyncPane({ lesson, stepIndex, dark }: CodeSyncPaneProps): React.JSX.Element {
  const step = lesson.steps[stepIndex];
  const snippet = step?.codeRef !== undefined ? lesson.snippets[step.codeRef.snippetId] : undefined;
  const codeRef = step?.codeRef;
  const [result, setResult] = useState<ShikiResult | null>(null);
  const [failed, setFailed] = useState<boolean>(false);
  const highlightRef = useRef<HTMLSpanElement | null>(null);

  const lines = useMemo(() => (snippet !== undefined ? snippet.code.split('\n') : []), [snippet]);
  const highlightSet = useMemo(() => new Set(codeRef?.highlightLines ?? []), [codeRef]);
  const firstHighlightLine = useMemo(
    () => (highlightSet.size > 0 ? Math.min(...highlightSet) : undefined),
    [highlightSet],
  );

  useEffect(() => {
    let alive = true;
    setFailed(false);
    if (snippet === undefined) {
      setResult(null);
      return;
    }
    const lang = snippet.lang;
    loadShiki()
      .then((fn) => {
        if (!alive) return;
        const html = fn(snippet.code, lang, dark);
        const lineCount = snippet.code.split('\n').length;
        setResult({ html, lines: lineCount, shiki: true });
      })
      .catch(() => {
        if (!alive) return;
        setResult(null);
        setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [snippet, dark]);

  useEffect(() => {
    highlightRef.current?.scrollIntoView({ block: 'nearest' });
  }, [stepIndex, result]);

  if (codeRef === undefined || snippet === undefined) {
    return (
      <div className="rounded-lg border border-line bg-surface p-4 text-sm text-muted">
        No synced snippet for this step.
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <p className="truncate font-mono text-xs font-semibold text-ink">{snippet.title}</p>
        <span className="shrink-0 rounded bg-canvas px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted">
          {snippet.lang}
        </span>
      </div>
      {failed && (
        <p className="rounded border border-conflict bg-conflict/10 px-2 py-1 text-xs text-conflict">
          Highlighter unavailable — showing plain code.
        </p>
      )}
      <div className="max-h-[420px] overflow-auto rounded-lg border border-line bg-surface font-mono text-xs leading-5">
        {result !== null && result.shiki ? (
          <ShikiLines html={result.html} highlightSet={highlightSet} highlightRef={highlightRef} />
        ) : (
          <pre className="p-0">
            <code>
              {lines.map((line, i) => {
                const ln = i + 1;
                const hi = highlightSet.has(ln);
                return (
                  <span
                    key={ln}
                    ref={ln === firstHighlightLine ? highlightRef : undefined}
                    className="flex"
                    style={{ opacity: highlightSet.size === 0 || hi ? 1 : 0.35 }}
                  >
                    <span className="w-10 shrink-0 select-none pr-2 text-right text-muted">{ln}</span>
                    <span className="whitespace-pre">{line === '' ? ' ' : escapeHtml(line)}</span>
                  </span>
                );
              })}
            </code>
          </pre>
        )}
      </div>
    </div>
  );
}

/**
 * Splits Shiki's <pre> into per-line rows so we can dim non-highlighted lines
 * and scroll the first highlighted line into view.
 */
function ShikiLines({
  html,
  highlightSet,
  highlightRef,
}: {
  html: string;
  highlightSet: Set<number>;
  highlightRef: React.RefObject<HTMLSpanElement | null>;
}): React.JSX.Element {
  const preLines = useMemo(() => html.match(/<span class="line">.*?<\/span>/g) ?? [], [html]);
  const firstHighlightLine = useMemo(
    () => (highlightSet.size > 0 ? Math.min(...highlightSet) : undefined),
    [highlightSet],
  );
  return (
    <pre className="p-0" aria-hidden={false}>
      <code>
        {preLines.map((lineHtml, i) => {
          const ln = i + 1;
          const hi = highlightSet.has(ln);
          return (
            <span
              key={ln}
              ref={ln === firstHighlightLine ? highlightRef : undefined}
              className="flex"
              style={{ opacity: highlightSet.size === 0 || hi ? 1 : 0.35 }}
              dangerouslySetInnerHTML={{ __html: `<span class="w-10 shrink-0 select-none pr-2 text-right" style="color:var(--c-muted)">${ln}</span>${lineHtml}` }}
            />
          );
        })}
      </code>
    </pre>
  );
}
