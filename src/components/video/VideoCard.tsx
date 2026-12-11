import { Link } from 'react-router-dom';
import { formatDuration, formatRelativeTime, formatViews } from '../../lib/format';
import type { VideoWithChannel } from '../../types/database';

interface VideoCardProps {
  video: VideoWithChannel;
  className?: string;
}

export function VideoCard({ video, className = '' }: VideoCardProps) {
  const duration = formatDuration(video.duration_seconds);
  const channelName = video.profiles?.display_name ?? 'StreamTube Creator';

  return (
    <Link
      to={`/watch/${video.id}`}
      className={`group flex flex-col gap-2.5 rounded-control focus-visible:outline-accent ${className}`}
    >
      <div className="relative aspect-video w-full overflow-hidden rounded-control border border-border bg-surface">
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
          <span className="absolute left-2 top-2 rounded-control bg-bg/85 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-text">
            Sample
          </span>
        )}

        {duration && (
          <span className="absolute bottom-2 right-2 rounded-control bg-bg/85 px-1.5 py-0.5 text-xs font-medium text-text">
            {duration}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <h3 className="type-card-title line-clamp-2 text-text transition-colors group-hover:text-white">
          {video.title}
        </h3>
        <p className="type-meta truncate">{channelName}</p>
        <p className="type-meta">
          {formatViews(video.view_count)} · {formatRelativeTime(video.created_at)}
        </p>
      </div>
    </Link>
  );
}
