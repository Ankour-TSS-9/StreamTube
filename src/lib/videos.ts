import { VIDEO_CATEGORIES, type VideoCategory, type VideoWithChannel } from '../types/database';

export interface VideoFilterOptions {
  query?: string;
  category?: string | null;
}

export function normalizeCategory(raw: string | null | undefined): VideoCategory | 'All' {
  if (!raw) return 'All';
  const match = VIDEO_CATEGORIES.find((cat) => cat.toLowerCase() === raw.trim().toLowerCase());
  return match ?? 'All';
}

/**
 * Case-insensitive filter on video title, channel display name, and category.
 */
export function filterVideos(
  videos: VideoWithChannel[],
  { query = '', category = 'All' }: VideoFilterOptions,
): VideoWithChannel[] {
  const normalizedCat = normalizeCategory(category);
  const needle = query.trim().toLowerCase();

  return videos.filter((video) => {
    if (normalizedCat !== 'All' && video.category !== normalizedCat) {
      return false;
    }
    if (!needle) return true;

    const titleMatch = video.title.toLowerCase().includes(needle);
    const channelName = video.profiles?.display_name ?? '';
    const channelMatch = channelName.toLowerCase().includes(needle);
    return titleMatch || channelMatch;
  });
}

/**
 * Orders videos from the last 30 days by view_count desc then like_count desc;
 * if fewer than `minCount` (default 8), fills with the most-viewed of all time.
 */
export function computeTrendingVideos(
  videos: VideoWithChannel[],
  now: Date = new Date(),
  minCount = 8,
): VideoWithChannel[] {
  const cutoffMs = now.getTime() - 30 * 86_400_000;

  const recent = videos
    .filter((v) => {
      const ts = new Date(v.created_at).getTime();
      return Number.isFinite(ts) && ts >= cutoffMs;
    })
    .sort((a, b) => {
      if (b.view_count !== a.view_count) return b.view_count - a.view_count;
      return b.like_count - a.like_count;
    });

  if (recent.length >= minCount) {
    return recent;
  }

  const seenIds = new Set(recent.map((v) => v.id));
  const backfill = [...videos]
    .filter((v) => !seenIds.has(v.id))
    .sort((a, b) => {
      if (b.view_count !== a.view_count) return b.view_count - a.view_count;
      return b.like_count - a.like_count;
    })
    .slice(0, Math.max(0, minCount - recent.length));

  return [...recent, ...backfill];
}

/**
 * Picks the featured video for the hero: most-viewed if views > 0, otherwise newest.
 */
export function pickFeaturedVideo(videos: VideoWithChannel[]): VideoWithChannel | null {
  if (videos.length === 0) return null;
  const sorted = [...videos].sort((a, b) => {
    if (b.view_count !== a.view_count) return b.view_count - a.view_count;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
  return sorted[0] ?? null;
}
