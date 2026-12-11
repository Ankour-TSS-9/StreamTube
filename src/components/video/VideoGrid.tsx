import type { VideoWithChannel } from '../../types/database';
import { VideoCardSkeleton } from '../ui/Skeleton';
import { VideoCard } from './VideoCard';

interface VideoGridProps {
  videos: VideoWithChannel[];
  loading?: boolean;
  skeletonCount?: number;
}

export function VideoGrid({ videos, loading = false, skeletonCount = 8 }: VideoGridProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: skeletonCount }).map((_, index) => (
          <VideoCardSkeleton key={index} />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {videos.map((video) => (
        <VideoCard key={video.id} video={video} />
      ))}
    </div>
  );
}
