// NotFound — §10 contract: unknown lesson/route shows a catalog link.

import { Link, useSearchParams } from 'react-router-dom';

export function NotFound({ message }: { message?: string | undefined }): React.JSX.Element {
  const [params] = useSearchParams();
  const attempted = params.get('path');
  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-xl flex-col items-center justify-center px-4 text-center">
      <p className="font-mono text-6xl font-extrabold text-muted">404</p>
      <h1 className="mt-3 text-xl font-bold text-ink">{message ?? 'This page does not exist.'}</h1>
      {attempted !== null && attempted !== '' && (
        <p className="mt-1 font-mono text-xs text-muted">Attempted: {attempted}</p>
      )}
      <p className="mt-2 text-sm text-muted">
        The lesson id may be wrong — deep links look like{' '}
        <code className="font-mono text-xs">?lesson=context-compaction&amp;step=4</code>.
      </p>
      <Link to="/" className="mt-5 rounded-lg bg-active px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90">
        Back to the catalog
      </Link>
    </div>
  );
}

export default NotFound;
