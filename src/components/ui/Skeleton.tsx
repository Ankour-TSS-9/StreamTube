interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return <div aria-hidden="true" className={`animate-pulse rounded-control bg-surface-2 ${className}`} />;
}

export function VideoCardSkeleton() {
  return (
    <div className="flex flex-col gap-2.5">
      <Skeleton className="aspect-video w-full rounded-control" />
      <Skeleton className="h-4 w-5/6" />
      <Skeleton className="h-3.5 w-1/2" />
      <Skeleton className="h-3 w-2/5" />
    </div>
  );
}
