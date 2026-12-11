import type { ReactNode } from 'react';
import type { VideoWithChannel } from '../../types/database';
import { VideoCardSkeleton } from '../ui/Skeleton';
import { VideoCard } from './VideoCard';

interface VideoRowProps {
  title: string;
  videos: VideoWithChannel[];
  loading?: boolean;
  action?: ReactNode;
}

export function VideoRow({ title, videos, loading = false, action }: VideoRowProps) {
  if (!loading && videos.length === 0) {
    return null;
  }

  return (
    <section aria-label={title} className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="type-section-heading text-text">{title}</h2>
        {action}
      </div>

      <div className="scrollbar-none -mx-4 flex gap-4 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
        {loading
          ? Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="w-[240px] shrink-0 md:w-[256px]">
                <VideoCardSkeleton />
              </div>
            ))
          : videos.map((video) => (
              <VideoCard
                key={video.id}
                video={video}
                className="w-[240px] shrink-0 md:w-[256px]"
              />
            ))}
      </div>
    </section>
  );
}
