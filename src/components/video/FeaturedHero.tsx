import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Info, Play, X } from 'lucide-react';
import { formatDuration, formatRelativeTime, formatViews, getYear } from '../../lib/format';
import type { VideoWithChannel } from '../../types/database';
import { Skeleton } from '../ui/Skeleton';

interface FeaturedHeroProps {
  video: VideoWithChannel | null;
  loading?: boolean;
}

export function FeaturedHeroSkeleton() {
  return <Skeleton className="h-[320px] w-full rounded-panel-lg md:h-[540px]" />;
}

export function FeaturedHero({ video, loading = false }: FeaturedHeroProps) {
  const [infoOpen, setInfoOpen] = useState(false);

  useEffect(() => {
    if (!infoOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setInfoOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [infoOpen]);

  if (loading) {
    return <FeaturedHeroSkeleton />;
  }

  if (!video) {
    return null;
  }

  const duration = formatDuration(video.duration_seconds);
  const year = getYear(video.created_at);
  const metaParts = [year, video.category, duration].filter(Boolean);

  return (
    <>
      <section
        aria-label="Featured video"
        className="relative h-[320px] w-full overflow-hidden rounded-panel-lg border border-border bg-surface md:h-[540px]"
      >
        {video.thumbnail_url && (
          <img
            src={video.thumbnail_url}
            alt={video.title}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}

        {/* Left-to-right and bottom dark fades into --bg */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-bg via-bg/80 to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-bg via-bg/35 to-transparent"
        />

        <div className="relative z-10 flex h-full flex-col justify-end p-5 md:max-w-3xl md:p-12">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-block rounded-pill bg-accent px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-on-accent">
              FEATURED
            </span>
            {video.isSample && (
              <span className="inline-block rounded-pill border border-border bg-surface-2/90 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                Sample
              </span>
            )}
          </div>

          <h1 className="type-display mt-3 line-clamp-2 text-text">{video.title}</h1>

          {metaParts.length > 0 && (
            <p className="type-body-sm mt-2.5 text-text-muted">{metaParts.join(' · ')}</p>
          )}

          {video.description && (
            <p className="type-body-sm mt-2.5 line-clamp-2 max-w-xl text-text/90 md:type-body">
              {video.description}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              to={`/watch/${video.id}`}
              className="type-button inline-flex items-center gap-2 rounded-pill bg-text px-6 py-2.5 text-on-light transition-opacity hover:opacity-90"
            >
              <Play className="h-4 w-4 fill-on-light" aria-hidden="true" />
              Play
            </Link>
            <button
              type="button"
              onClick={() => setInfoOpen(true)}
              className="type-button inline-flex items-center gap-2 rounded-pill border border-border bg-surface-2/90 px-5 py-2.5 text-text transition-colors hover:border-text-muted"
            >
              <Info className="h-4 w-4" aria-hidden="true" />
              More info
            </button>
          </div>
        </div>
      </section>

      {infoOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="featured-info-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-bg/80 p-4 backdrop-blur-sm"
          onClick={() => setInfoOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-panel-lg border border-border bg-surface p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-accent">
                  {video.category}
                </span>
                <h2 id="featured-info-title" className="type-page-title mt-1 text-text">
                  {video.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                aria-label="Close details"
                className="rounded-control border border-border bg-surface-2 p-1.5 text-text-muted hover:text-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="type-meta mt-2">
              {video.profiles?.display_name ?? 'StreamTube Creator'} ·{' '}
              {formatViews(video.view_count)} · {formatRelativeTime(video.created_at)}
            </p>

            <p className="type-body-sm mt-4 whitespace-pre-line text-text/90">
              {video.description || 'No description provided.'}
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                className="type-button rounded-pill border border-border bg-surface-2 px-4 py-2 text-sm text-text"
              >
                Close
              </button>
              <Link
                to={`/watch/${video.id}`}
                className="type-button inline-flex items-center gap-2 rounded-pill bg-accent px-5 py-2 text-sm text-on-accent"
              >
                <Play className="h-4 w-4 fill-on-accent" aria-hidden="true" />
                Watch video
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
