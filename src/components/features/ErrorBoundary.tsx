// Route-level error boundaries — §4.2 contract: on lesson render failure show
// the lesson title (when known), an error ID, a "Reset progress for this
// lesson" action, and a link to the lesson's sources.

import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { useProgress } from '../../hooks/useProgress';
import { shortHash } from '../../lib/utils';

interface Props {
  children: ReactNode;
  /** Shown in the fallback when available. */
  contextTitle?: string;
}

interface State {
  error: Error | null;
}

export class RouteErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Kept minimal: the UI below is the contract; console noise in prod is
    // avoided, dev overlay comes from scene invariant throws.
  }

  reset = (): void => {
    this.setState({ error: null });
  };

  render(): ReactNode {
    if (this.state.error !== null) {
      return <BoundaryFallback error={this.state.error} contextTitle={this.props.contextTitle} onReset={this.reset} />;
    }
    return this.props.children;
  }
}

function BoundaryFallback({
  error,
  contextTitle,
  onReset,
}: {
  error: Error;
  contextTitle?: string | undefined;
  onReset: () => void;
}): React.JSX.Element {
  const { lessonId } = useParams<{ lessonId: string }>();
  const progress = useProgress();
  const errorId = `ei-${shortHash(`${error.name}:${error.message}`)}`;
  const title = contextTitle ?? (lessonId !== undefined ? lessonId : 'this page');

  return (
    <div className="mx-auto max-w-2xl px-4 py-16" role="alert">
      <div className="rounded-xl border border-error bg-surface p-6">
        <p className="flex items-center gap-2 text-sm font-semibold text-error">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" /> Something broke while rendering {title}.
        </p>
        <p className="mt-2 font-mono text-xs text-muted">Error ID: {errorId}</p>
        {error.message !== '' && (
          <p className="mt-2 rounded-lg border border-line bg-canvas p-3 font-mono text-xs text-ink">{error.message}</p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {lessonId !== undefined && (
            <button
              type="button"
              onClick={() => {
                progress.resetLesson(lessonId);
                onReset();
              }}
              className="rounded-md border border-line bg-surface px-3 py-2 text-sm font-semibold text-ink hover:border-active"
            >
              Reset progress for this lesson
            </button>
          )}
          <button
            type="button"
            onClick={onReset}
            className="rounded-md border border-line bg-surface px-3 py-2 text-sm font-semibold text-ink hover:border-active"
          >
            Try again
          </button>
          <Link to="/sources" className="rounded-md border border-line bg-surface px-3 py-2 text-sm font-semibold text-ink hover:border-active">
            View sources
          </Link>
          <Link to="/" className="rounded-md border border-line bg-surface px-3 py-2 text-sm font-semibold text-ink hover:border-active">
            Back to catalog
          </Link>
        </div>
      </div>
    </div>
  );
}
