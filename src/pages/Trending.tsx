import { Link } from 'react-router-dom';
import { Flame } from 'lucide-react';
import { VideoGrid } from '../components/video/VideoGrid';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { usePageMeta } from '../hooks/usePageMeta';
import { useTrendingVideos } from '../hooks/useVideos';

export default function Trending() {
  const trendingQuery = useTrendingVideos();

  usePageMeta({
    title: 'Trending',
    description: 'Most-watched videos on StreamTube from the past 30 days.',
  });

  if (trendingQuery.isError) {
    return (
      <ErrorState
        title="Unable to load trending videos"
        message={
          trendingQuery.error instanceof Error
            ? trendingQuery.error.message
            : 'Please try again in a moment.'
        }
        onRetry={() => void trendingQuery.refetch()}
      />
    );
  }

  const videos = trendingQuery.data?.videos ?? [];
  const isSampleFallback = trendingQuery.data?.isSampleFallback ?? false;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="type-page-title text-text">Trending</h1>
        <p className="type-body-sm text-text-muted">
          Most-watched videos from the past 30 days, filled with top all-time releases.
        </p>
      </div>

      {isSampleFallback && !trendingQuery.isLoading && (
        <div
          role="status"
          className="rounded-panel border border-border bg-surface px-4 py-2.5 text-sm text-text-muted"
        >
          Showing clearly labelled <strong className="font-semibold text-text">Sample</strong>{' '}
          videos because no videos have been uploaded yet.
        </div>
      )}

      {!trendingQuery.isLoading && videos.length === 0 ? (
        <EmptyState
          icon={<Flame className="h-8 w-8" aria-hidden="true" />}
          title="Nothing trending yet"
          description="Be the first to share a video on StreamTube."
          action={
            <Link
              to="/upload"
              className="type-button rounded-pill bg-accent px-5 py-2 text-sm text-on-accent"
            >
              Upload video
            </Link>
          }
        />
      ) : (
        <VideoGrid videos={videos} loading={trendingQuery.isLoading} />
      )}
    </div>
  );
}
