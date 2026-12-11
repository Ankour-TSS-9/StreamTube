import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import { Avatar } from '../components/ui/Avatar';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Skeleton } from '../components/ui/Skeleton';
import { VideoGrid } from '../components/video/VideoGrid';
import { usePageMeta } from '../hooks/usePageMeta';
import { useSubscriptionsFeed } from '../hooks/useAccount';

export default function Subscriptions() {
  const subsQuery = useSubscriptionsFeed();

  usePageMeta({
    title: 'Subscriptions',
    description: 'Latest uploads from the channels you follow on StreamTube.',
  });

  if (subsQuery.isError) {
    return (
      <ErrorState
        title="Unable to load subscriptions"
        message={
          subsQuery.error instanceof Error ? subsQuery.error.message : 'Please try again.'
        }
        onRetry={() => void subsQuery.refetch()}
      />
    );
  }

  const channels = subsQuery.data?.channels ?? [];
  const videos = subsQuery.data?.videos ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="type-page-title text-text">Subscriptions</h1>
        <p className="type-body-sm text-text-muted">
          Latest uploads from channels you follow.
        </p>
      </div>

      {subsQuery.isLoading ? (
        <>
          <div className="flex gap-3 overflow-hidden">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-40 shrink-0 rounded-pill" />
            ))}
          </div>
          <VideoGrid videos={[]} loading skeletonCount={4} />
        </>
      ) : channels.length === 0 ? (
        <EmptyState
          icon={<Users className="h-8 w-8" aria-hidden="true" />}
          title="No subscriptions yet"
          description="Open any video or channel page and select Subscribe to see new releases here."
          action={
            <Link
              to="/"
              className="type-button rounded-pill bg-text px-5 py-2 text-sm text-on-light"
            >
              Discover channels
            </Link>
          }
        />
      ) : (
        <>
          {/* Subscribed channels strip */}
          <section aria-label="Subscribed channels">
            <div className="scrollbar-none -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
              {channels.map((channel) => (
                <Link
                  key={channel.id}
                  to={`/channel/${channel.id}`}
                  className="inline-flex shrink-0 items-center gap-2.5 rounded-pill border border-border bg-surface px-3.5 py-1.5 transition-colors hover:border-text-muted"
                >
                  <Avatar
                    name={channel.display_name}
                    src={channel.avatar_url}
                    size="sm"
                    decorative
                  />
                  <span className="type-body-sm font-medium text-text">
                    {channel.display_name}
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {videos.length === 0 ? (
            <EmptyState
              icon={<Users className="h-8 w-8" aria-hidden="true" />}
              title="No videos from your channels yet"
              description="Channels you follow haven't published any videos yet."
            />
          ) : (
            <VideoGrid videos={videos} />
          )}
        </>
      )}
    </div>
  );
}
