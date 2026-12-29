// Track page — a single track's courses and chapters.

import { Link, useParams } from 'react-router-dom';
import { CourseCatalog } from '../components/features/CourseCatalog';
import { findTrack } from '../data/tracks';
import { NotFound } from './NotFound';

export default function TrackPage(): React.JSX.Element {
  const { trackId } = useParams<{ trackId: string }>();
  const track = findTrack(trackId);

  if (track === undefined) {
    return <NotFound message="That track does not exist." />;
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10">
      <p className="font-mono text-xs uppercase tracking-wide text-muted">
        <Link to="/" className="hover:text-active">Catalog</Link> / track
      </p>
      <h1 className="mt-2 text-3xl font-extrabold text-ink">{track.title}</h1>
      <p className="mt-2 max-w-2xl text-muted">{track.summary}</p>
      <div className="mt-8">
        <CourseCatalog tracks={[track]} />
      </div>
    </div>
  );
}
