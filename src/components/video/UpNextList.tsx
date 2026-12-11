import { Link } from 'react-router-dom';
import { formatDuration, formatRelativeTime, formatViews } from '../../lib/format';
import type { VideoWithChannel } from '../../types/database';
import { Skeleton } from '../ui/Skeleton';

interface UpNextListProps {
  videos: VideoWithChannel[];
  loading?: boolean;
}

export function UpNextList({ videos, loading = false }: UpNextListProps) {
  return (
    <aside aria-label="Up next" className="flex flex-col gap-3">
      <h2 className="type-section-heading text-text">Up next</h2>

      {loading ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex gap-3">
              <Skeleton className="h-[94px] w-[168px] shrink-0 rounded-control" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-3.5 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : videos.length === 0 ? (
        <p className="type-body-sm rounded-panel border border-border bg-surface p-4 text-text-muted">
          No additional videos available yet.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {videos.map((video) => {
            const duration = formatDuration(video.duration_seconds);
            const channelName = video.profiles?.display_name ?? 'StreamTube Creator';

            return (
              <Link
                key={video.id}
                to={`/watch/${video.id}`}
                className="group flex gap-3 rounded-control p-1 transition-colors hover:bg-surface focus-visible:outline-accent"
              >
                <div className="relative h-[94px] w-[168px] shrink-0 overflow-hidden rounded-control border border-border bg-surface">
                  {video.thumbnail_url ? (
                    <img
                      src={video.thumbnail_url}
                      alt={video.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-surface-2 text-xs text-text-muted">
                      {video.category}
                    </div>
                  )}
                  {video.isSample && (
                    <span className="absolute left-1.5 top-1.5 rounded-control bg-bg/85 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-text">
                      Sample
                    </span>
                  )}
                  {duration && (
                    <span className="absolute bottom-1.5 right-1.5 rounded-control bg-bg/85 px-1.5 py-0.5 text-[11px] font-medium text-text">
                      {duration}
                    </span>
                  )}
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-1 py-0.5">
                  <h3 className="type-card-title line-clamp-2 text-sm text-text group-hover:text-white">
                    {video.title}
                  </h3>
                  <p className="type-meta truncate">{channelName}</p>
                  <p className="type-meta">
                    {formatViews(video.view_count)} · {formatRelativeTime(video.created_at)}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </aside>
  );
}
