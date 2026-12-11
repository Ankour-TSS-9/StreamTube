import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Film, ThumbsDown, ThumbsUp } from 'lucide-react';
import { CommentSection } from '../components/comments/CommentSection';
import { Avatar } from '../components/ui/Avatar';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Skeleton } from '../components/ui/Skeleton';
import { UpNextList } from '../components/video/UpNextList';
import { useAuth } from '../hooks/useAuth';
import { usePageMeta } from '../hooks/usePageMeta';
import {
  useChannelSubscriberCount,
  useIsSubscribed,
  useToggleSubscription,
} from '../hooks/useSubscription';
import { videoQueryKeys } from '../hooks/useVideos';
import {
  useToggleReaction,
  useUpNextVideos,
  useUserReaction,
  useVideoDetail,
} from '../hooks/useWatch';
import { formatCompactNumber, formatRelativeTime, formatViews } from '../lib/format';
import { supabase } from '../lib/supabase';

export default function Watch() {
  const { id: videoId } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const videoQuery = useVideoDetail(videoId);
  const video = videoQuery.data ?? null;

  const upNextQuery = useUpNextVideos(video);
  const userReactionQuery = useUserReaction(video?.id, Boolean(video && !video.isSample));
  const toggleReaction = useToggleReaction(video?.id ?? '');

  const subscriberCountQuery = useChannelSubscriberCount(
    video?.owner_id,
    Boolean(video?.isSample),
  );
  const isSubscribedQuery = useIsSubscribed(video?.owner_id, Boolean(video?.isSample));
  const toggleSubscription = useToggleSubscription(video?.owner_id ?? '');

  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Per-page title + Open Graph tags — update once video data is available
  usePageMeta({
    title: video?.title,
    description: video?.description
      ? video.description.slice(0, 155)
      : 'Watch this video on StreamTube.',
    ogType: 'video.other',
    ogImage: video?.thumbnail_url ?? undefined,
    ogUrl: typeof window !== 'undefined' ? window.location.href : undefined,
  });

  const countedViewRef = useRef<string | null>(null);
  const recordedHistoryRef = useRef<string | null>(null);

  // Reset per-video UI toggles when navigating to a different video
  useEffect(() => {
    setDescriptionExpanded(false);
    setActionError(null);
  }, [videoId]);

  // Increment view count once per watch page visit (StrictMode-safe)
  useEffect(() => {
    if (!video || video.isSample || !supabase) return;
    if (countedViewRef.current === video.id) return;

    countedViewRef.current = video.id;
    void Promise.resolve(
      supabase.rpc('increment_view_count', { p_video_id: video.id }),
    ).catch(() => undefined);
  }, [video]);

  // Record watch history once per (video, signed-in user) visit
  useEffect(() => {
    if (!video || video.isSample || !user || !supabase) return;
    const historyKey = `${video.id}:${user.id}`;
    if (recordedHistoryRef.current === historyKey) return;

    recordedHistoryRef.current = historyKey;
    void Promise.resolve(
      supabase
        .from('watch_history')
        .upsert(
          {
            user_id: user.id,
            video_id: video.id,
            watched_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,video_id' },
        ),
    )
      .then(() => {
        void queryClient.invalidateQueries({
          queryKey: videoQueryKeys.continueWatching(user.id),
        });
      })
      .catch(() => undefined);
  }, [video, user, queryClient]);

  const redirectToAuth = () => {
    const returnTo = encodeURIComponent(`${location.pathname}${location.search}`);
    navigate(`/auth?redirect=${returnTo}`);
  };

  const handleReact = async (reaction: 'like' | 'dislike') => {
    setActionError(null);
    if (!user) {
      redirectToAuth();
      return;
    }
    if (!video || video.isSample) {
      setActionError('Sample preview videos cannot be rated. Upload a real video to interact.');
      return;
    }

    try {
      await toggleReaction.mutateAsync({
        nextReaction: reaction,
        previousReaction: userReactionQuery.data ?? null,
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update reaction.');
    }
  };

  const handleSubscribe = async () => {
    setActionError(null);
    if (!user) {
      redirectToAuth();
      return;
    }
    if (!video || video.isSample) {
      setActionError('Sample preview channels cannot be subscribed to.');
      return;
    }

    try {
      await toggleSubscription.mutateAsync(Boolean(isSubscribedQuery.data));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update subscription.');
    }
  };

  if (videoQuery.isLoading) {
    return (
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_392px]">
        <div className="space-y-4">
          <Skeleton className="aspect-video w-full rounded-panel" />
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-12 w-full" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[94px] w-full rounded-control" />
          ))}
        </div>
      </div>
    );
  }

  if (videoQuery.isError) {
    return (
      <ErrorState
        title="Unable to load video"
        message={
          videoQuery.error instanceof Error
            ? videoQuery.error.message
            : 'Please check your connection and try again.'
        }
        onRetry={() => void videoQuery.refetch()}
      />
    );
  }

  if (!video) {
    return (
      <EmptyState
        icon={<Film className="h-8 w-8" aria-hidden="true" />}
        title="Video not found"
        description="This video may have been removed or the link may be incorrect."
        action={
          <Link
            to="/"
            className="type-button rounded-pill bg-accent px-5 py-2.5 text-sm text-on-accent"
          >
            Back to Home
          </Link>
        }
      />
    );
  }

  const channelName = video.profiles?.display_name ?? 'StreamTube Creator';
  const subscriberCount = subscriberCountQuery.data ?? 0;
  const isSubscribed = Boolean(isSubscribedQuery.data);
  const userReaction = userReactionQuery.data ?? null;
  const isOwnChannel = Boolean(user && user.id === video.owner_id);
  const hasLongDescription =
    video.description.length > 160 || video.description.split('\n').length > 3;

  return (
    <div className="mx-auto grid max-w-[1344px] grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_392px]">
      {/* Primary watch column */}
      <div className="flex min-w-0 flex-col gap-4">
        {/* Video Player */}
        <div className="relative aspect-video w-full overflow-hidden rounded-panel border border-border bg-black">
          {video.video_url ? (
            <video
              key={video.id}
              src={video.video_url}
              poster={video.thumbnail_url ?? undefined}
              controls
              playsInline
              preload="metadata"
              className="h-full w-full bg-black object-contain"
            />
          ) : (
            <div className="relative flex h-full w-full items-center justify-center">
              {video.thumbnail_url && (
                <img
                  src={video.thumbnail_url}
                  alt={video.title}
                  className="h-full w-full object-cover opacity-50"
                />
              )}
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-bg/60 px-6 text-center">
                <span className="rounded-pill bg-accent px-3 py-1 text-xs font-bold uppercase tracking-wider text-on-accent">
                  Sample Preview
                </span>
                <p className="type-body-sm mt-3 max-w-md text-text">
                  Sample items include placeholder artwork only. Upload a video to play real media.
                </p>
                <Link
                  to="/upload"
                  className="type-button mt-4 rounded-pill bg-text px-5 py-2 text-sm text-on-light"
                >
                  Upload a video
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Title & Meta */}
        <div>
          <h1 className="type-page-title text-text">{video.title}</h1>
          <p className="type-meta mt-1">
            {formatViews(video.view_count)} · {formatRelativeTime(video.created_at)} ·{' '}
            {video.category}
          </p>
        </div>

        {/* Channel & Reaction Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-y border-border py-3.5">
          <div className="flex flex-wrap items-center gap-3.5">
            <Link to={`/channel/${video.owner_id}`} className="shrink-0">
              <Avatar name={channelName} src={video.profiles?.avatar_url} size="md" />
            </Link>
            <div className="min-w-0">
              <Link
                to={`/channel/${video.owner_id}`}
                className="block truncate text-base font-semibold text-text hover:underline"
              >
                {channelName}
              </Link>
              <p className="type-meta">
                {formatCompactNumber(subscriberCount)}{' '}
                {subscriberCount === 1 ? 'subscriber' : 'subscribers'}
              </p>
            </div>

            {!isOwnChannel && (
              <button
                type="button"
                onClick={() => void handleSubscribe()}
                disabled={toggleSubscription.isPending}
                aria-pressed={isSubscribed}
                className={`type-button ml-1 rounded-pill px-5 py-2 text-sm transition-colors disabled:opacity-60 ${
                  isSubscribed
                    ? 'border border-border bg-surface-2 text-text hover:border-text-muted'
                    : 'bg-text text-on-light hover:opacity-90'
                }`}
              >
                {isSubscribed ? 'Subscribed' : 'Subscribe'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleReact('like')}
              disabled={toggleReaction.isPending}
              aria-pressed={userReaction === 'like'}
              className={`type-button inline-flex items-center gap-2 rounded-pill px-4 py-2 text-sm transition-colors disabled:opacity-60 ${
                userReaction === 'like'
                  ? 'bg-text text-on-light'
                  : 'border border-border bg-surface-2 text-text hover:border-text-muted'
              }`}
            >
              <ThumbsUp className="h-4 w-4" aria-hidden="true" />
              <span>Like</span>
              <span className="tabular-nums">{formatCompactNumber(video.like_count)}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleReact('dislike')}
              disabled={toggleReaction.isPending}
              aria-pressed={userReaction === 'dislike'}
              aria-label="Dislike"
              className={`type-button inline-flex items-center gap-2 rounded-pill px-4 py-2 text-sm transition-colors disabled:opacity-60 ${
                userReaction === 'dislike'
                  ? 'bg-text text-on-light'
                  : 'border border-border bg-surface-2 text-text hover:border-text-muted'
              }`}
            >
              <ThumbsDown className="h-4 w-4" aria-hidden="true" />
              <span>Dislike</span>
            </button>
          </div>
        </div>

        {actionError && (
          <div
            role="alert"
            className="rounded-control border border-accent/60 bg-accent/10 px-4 py-2.5 text-sm text-text"
          >
            {actionError}
          </div>
        )}

        {/* Description Panel */}
        <section
          aria-label="Video description"
          className="rounded-panel border border-border bg-surface p-4"
        >
          <p
            className={`type-body-sm whitespace-pre-line text-text/90 ${
              descriptionExpanded ? '' : 'line-clamp-3'
            }`}
          >
            {video.description || 'No description provided.'}
          </p>
          {hasLongDescription && (
            <button
              type="button"
              onClick={() => setDescriptionExpanded((prev) => !prev)}
              className="mt-2 text-sm font-semibold text-text hover:underline"
            >
              {descriptionExpanded ? 'Show less' : 'Show more'}
            </button>
          )}
        </section>

        {/* Comments */}
        <CommentSection videoId={video.id} isSample={Boolean(video.isSample)} />
      </div>

      {/* Right column: Up Next */}
      <div>
        <UpNextList videos={upNextQuery.data ?? []} loading={upNextQuery.isLoading} />
      </div>
    </div>
  );
}
