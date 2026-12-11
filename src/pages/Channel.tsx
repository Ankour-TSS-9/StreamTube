import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Film, Users } from 'lucide-react';
import { Avatar } from '../components/ui/Avatar';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Skeleton } from '../components/ui/Skeleton';
import { VideoGrid } from '../components/video/VideoGrid';
import { useChannelData } from '../hooks/useAccount';
import { useAuth } from '../hooks/useAuth';
import { usePageMeta } from '../hooks/usePageMeta';
import {
  useChannelSubscriberCount,
  useIsSubscribed,
  useToggleSubscription,
} from '../hooks/useSubscription';
import { formatCompactNumber } from '../lib/format';

export default function Channel() {
  const { id: channelId } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [subError, setSubError] = useState<string | null>(null);

  const channelQuery = useChannelData(channelId);
  const isSample = channelQuery.data?.isSample ?? false;
  const profile = channelQuery.data?.profile ?? null;
  const videos = channelQuery.data?.videos ?? [];

  const subscriberCountQuery = useChannelSubscriberCount(channelId, isSample);
  const isSubscribedQuery = useIsSubscribed(channelId, isSample);
  const toggleSubscription = useToggleSubscription(channelId ?? '');

  const isOwnChannel = Boolean(user && channelId && user.id === channelId);
  const isSubscribed = Boolean(isSubscribedQuery.data);
  const subscriberCount = subscriberCountQuery.data ?? 0;

  usePageMeta({
    title: profile ? `${profile.display_name}'s channel` : 'Channel',
    description: profile
      ? `Watch videos from ${profile.display_name} on StreamTube.`
      : 'Watch videos on StreamTube.',
  });

  const handleSubscribe = async () => {
    setSubError(null);
    if (!user) {
      const returnTo = encodeURIComponent(`${location.pathname}${location.search}`);
      navigate(`/auth?redirect=${returnTo}`);
      return;
    }
    if (isSample) {
      setSubError('Sample preview channels cannot be subscribed to.');
      return;
    }
    try {
      await toggleSubscription.mutateAsync(isSubscribed);
    } catch (err) {
      setSubError(err instanceof Error ? err.message : 'Unable to update subscription.');
    }
  };

  if (channelQuery.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-28 w-full rounded-panel" />
        <VideoGrid videos={[]} loading skeletonCount={4} />
      </div>
    );
  }

  if (channelQuery.isError) {
    return (
      <ErrorState
        title="Unable to load channel"
        message={
          channelQuery.error instanceof Error
            ? channelQuery.error.message
            : 'Please try again.'
        }
        onRetry={() => void channelQuery.refetch()}
      />
    );
  }

  if (!profile) {
    return (
      <EmptyState
        icon={<Users className="h-8 w-8" aria-hidden="true" />}
        title="Channel not found"
        description="This creator channel does not exist or could not be loaded."
        action={
          <Link
            to="/"
            className="type-button rounded-pill bg-accent px-5 py-2 text-sm text-on-accent"
          >
            Back to Home
          </Link>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-panel-lg border border-border bg-surface p-6">
        <div className="flex items-center gap-4">
          <Avatar name={profile.display_name} src={profile.avatar_url} size="lg" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="type-page-title text-text">{profile.display_name}</h1>
              {isSample && (
                <span className="rounded-control bg-surface-2 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                  Sample
                </span>
              )}
            </div>
            <p className="type-meta mt-1">
              {formatCompactNumber(subscriberCount)}{' '}
              {subscriberCount === 1 ? 'subscriber' : 'subscribers'} · {videos.length}{' '}
              {videos.length === 1 ? 'video' : 'videos'}
            </p>
          </div>
        </div>

        {isOwnChannel ? (
          <Link
            to="/settings"
            className="type-button rounded-pill border border-border bg-surface-2 px-5 py-2 text-sm text-text hover:border-text-muted"
          >
            Edit channel
          </Link>
        ) : (
          <button
            type="button"
            disabled={toggleSubscription.isPending}
            onClick={() => void handleSubscribe()}
            aria-pressed={isSubscribed}
            className={`type-button rounded-pill px-5 py-2 text-sm transition-colors disabled:opacity-60 ${
              isSubscribed
                ? 'border border-border bg-surface-2 text-text hover:border-text-muted'
                : 'bg-text text-on-light hover:opacity-90'
            }`}
          >
            {isSubscribed ? 'Subscribed' : 'Subscribe'}
          </button>
        )}
      </header>

      {subError && (
        <div
          role="alert"
          className="rounded-control border border-accent/60 bg-accent/10 px-4 py-2.5 text-sm text-text"
        >
          {subError}
        </div>
      )}

      <section aria-labelledby="channel-videos-heading" className="flex flex-col gap-4">
        <h2 id="channel-videos-heading" className="type-section-heading text-text">
          Videos
        </h2>

        {videos.length === 0 ? (
          <EmptyState
            icon={<Film className="h-8 w-8" aria-hidden="true" />}
            title="No videos uploaded yet"
            description="This channel hasn't published any videos yet."
          />
        ) : (
          <VideoGrid videos={videos} />
        )}
      </section>
    </div>
  );
}
