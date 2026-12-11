import { Link, useSearchParams } from 'react-router-dom';
import { Film, Search } from 'lucide-react';
import { usePageMeta } from '../hooks/usePageMeta';
import { CategoryChips, type CategoryFilter } from '../components/video/CategoryChips';
import { FeaturedHero } from '../components/video/FeaturedHero';
import { VideoGrid } from '../components/video/VideoGrid';
import { VideoRow } from '../components/video/VideoRow';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { useAuth } from '../hooks/useAuth';
import { useContinueWatching, useLatestVideos, useTrendingVideos } from '../hooks/useVideos';
import { filterVideos, normalizeCategory, pickFeaturedVideo } from '../lib/videos';

export default function Home() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawQuery = searchParams.get('q') ?? '';
  const selectedCategory: CategoryFilter = normalizeCategory(searchParams.get('cat'));
  const isFiltered = Boolean(rawQuery.trim()) || selectedCategory !== 'All';

  usePageMeta({
    title: isFiltered
      ? rawQuery.trim()
        ? `Search: "${rawQuery.trim()}"`
        : `${selectedCategory} videos`
      : undefined,
    description:
      'Watch, share, and discover curated videos in a calm, cinematic experience.',
  });

  const latestQuery = useLatestVideos();
  const trendingQuery = useTrendingVideos();
  const continueQuery = useContinueWatching();

  const handleSelectCategory = (category: CategoryFilter) => {
    const next = new URLSearchParams(searchParams);
    if (category === 'All') {
      next.delete('cat');
    } else {
      next.set('cat', category);
    }
    setSearchParams(next, { replace: true });
  };

  const handleClearFilters = () => {
    setSearchParams({}, { replace: true });
  };

  if (latestQuery.isError) {
    return (
      <ErrorState
        title="Unable to load videos"
        message={
          latestQuery.error instanceof Error
            ? latestQuery.error.message
            : 'Please check your connection and try again.'
        }
        onRetry={() => void latestQuery.refetch()}
      />
    );
  }

  const allVideos = latestQuery.data?.videos ?? [];
  const isSampleFallback = latestQuery.data?.isSampleFallback ?? false;
  const featuredVideo = pickFeaturedVideo(allVideos);
  const filteredVideos = filterVideos(allVideos, {
    query: rawQuery,
    category: selectedCategory,
  });

  const trendingVideos = trendingQuery.data?.videos ?? [];
  const continueVideos = continueQuery.data ?? [];

  return (
    <div className="flex flex-col gap-8">
      {isSampleFallback && !latestQuery.isLoading && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-panel border border-border bg-surface px-4 py-2.5 text-sm text-text-muted"
        >
          <span>
            Showing clearly labelled <strong className="font-semibold text-text">Sample</strong>{' '}
            videos because no videos have been uploaded yet.
          </span>
          <Link to="/upload" className="font-medium text-text underline-offset-4 hover:underline">
            Upload first video
          </Link>
        </div>
      )}

      {!isFiltered && (
        <FeaturedHero video={featuredVideo} loading={latestQuery.isLoading} />
      )}

      <CategoryChips selected={selectedCategory} onSelect={handleSelectCategory} />

      {isFiltered ? (
        <section aria-labelledby="filtered-results-heading" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 id="filtered-results-heading" className="type-page-title text-text">
                {rawQuery.trim()
                  ? `Search: "${rawQuery.trim()}"`
                  : `${selectedCategory} videos`}
              </h1>
              {!latestQuery.isLoading && (
                <p className="type-meta mt-0.5">
                  {filteredVideos.length} {filteredVideos.length === 1 ? 'video' : 'videos'}
                  {selectedCategory !== 'All' && rawQuery.trim()
                    ? ` in ${selectedCategory}`
                    : ''}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleClearFilters}
              className="type-button rounded-pill border border-border bg-surface-2 px-4 py-1.5 text-sm text-text hover:border-text-muted"
            >
              Clear filters
            </button>
          </div>

          {!latestQuery.isLoading && filteredVideos.length === 0 ? (
            <EmptyState
              icon={<Search className="h-8 w-8" aria-hidden="true" />}
              title="No matching videos"
              description="Try another search term or switch back to all categories."
              action={
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="type-button rounded-pill bg-text px-5 py-2 text-sm text-on-light"
                >
                  Show all videos
                </button>
              }
            />
          ) : (
            <VideoGrid videos={filteredVideos} loading={latestQuery.isLoading} />
          )}
        </section>
      ) : (
        <>
          {user && (continueQuery.isLoading || continueVideos.length > 0) && (
            <VideoRow
              title="Continue watching"
              videos={continueVideos}
              loading={continueQuery.isLoading}
              action={
                <Link to="/library" className="type-body-sm text-text-muted hover:text-text">
                  History
                </Link>
              }
            />
          )}

          <VideoRow
            title="Trending now"
            videos={trendingVideos}
            loading={trendingQuery.isLoading}
            action={
              <Link to="/trending" className="type-body-sm text-text-muted hover:text-text">
                View all
              </Link>
            }
          />

          <section aria-labelledby="latest-heading" className="flex flex-col gap-4">
            <h2 id="latest-heading" className="type-section-heading text-text">
              Latest
            </h2>
            {!latestQuery.isLoading && allVideos.length === 0 ? (
              <EmptyState
                icon={<Film className="h-8 w-8" aria-hidden="true" />}
                title="No videos yet"
                description="Upload a video to start building the StreamTube catalog."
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
              <VideoGrid videos={allVideos} loading={latestQuery.isLoading} />
            )}
          </section>
        </>
      )}
    </div>
  );
}
