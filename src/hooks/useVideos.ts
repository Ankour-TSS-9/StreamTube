import { useQuery } from '@tanstack/react-query';
import { SAMPLE_VIDEOS } from '../lib/sampleData';
import { supabase } from '../lib/supabase';
import { computeTrendingVideos } from '../lib/videos';
import type { VideoWithChannel } from '../types/database';
import { useAuth } from './useAuth';

export const videoQueryKeys = {
  all: ['videos'] as const,
  latest: ['videos', 'latest'] as const,
  trending: ['videos', 'trending'] as const,
  continueWatching: (userId: string) => ['videos', 'continue-watching', userId] as const,
  detail: (id: string) => ['videos', 'detail', id] as const,
  channel: (channelId: string) => ['videos', 'channel', channelId] as const,
};

export interface VideosQueryResult {
  videos: VideoWithChannel[];
  isSampleFallback: boolean;
}

function normalizeVideoRow(raw: Record<string, unknown>): VideoWithChannel {
  const profileRaw = raw.profiles as
    | { id: string; display_name: string; avatar_url: string | null }
    | Array<{ id: string; display_name: string; avatar_url: string | null }>
    | null
    | undefined;

  const profile = Array.isArray(profileRaw) ? (profileRaw[0] ?? null) : (profileRaw ?? null);

  return {
    id: String(raw.id),
    owner_id: String(raw.owner_id),
    title: String(raw.title ?? ''),
    description: String(raw.description ?? ''),
    thumbnail_url: typeof raw.thumbnail_url === 'string' ? raw.thumbnail_url : null,
    video_url: String(raw.video_url ?? ''),
    category: raw.category as VideoWithChannel['category'],
    view_count: Number(raw.view_count ?? 0),
    like_count: Number(raw.like_count ?? 0),
    duration_seconds:
      typeof raw.duration_seconds === 'number' ? raw.duration_seconds : null,
    created_at: String(raw.created_at ?? ''),
    profiles: profile,
    isSample: false,
  };
}

async function fetchLatestVideos(): Promise<VideosQueryResult> {
  if (!supabase) {
    return { videos: SAMPLE_VIDEOS, isSampleFallback: true };
  }

  const { data, error } = await supabase
    .from('videos')
    .select('*, profiles:owner_id(id, display_name, avatar_url)')
    .order('created_at', { ascending: false })
    .limit(60);

  if (error) {
    throw new Error(error.message);
  }

  if (!data || data.length === 0) {
    return { videos: SAMPLE_VIDEOS, isSampleFallback: true };
  }

  return {
    videos: (data as Record<string, unknown>[]).map(normalizeVideoRow),
    isSampleFallback: false,
  };
}

async function fetchTrendingVideos(): Promise<VideosQueryResult> {
  if (!supabase) {
    return {
      videos: computeTrendingVideos(SAMPLE_VIDEOS),
      isSampleFallback: true,
    };
  }

  const thirtyDaysAgoIso = new Date(Date.now() - 30 * 86_400_000).toISOString();

  const { data: recentData, error: recentError } = await supabase
    .from('videos')
    .select('*, profiles:owner_id(id, display_name, avatar_url)')
    .gte('created_at', thirtyDaysAgoIso)
    .order('view_count', { ascending: false })
    .order('like_count', { ascending: false })
    .limit(40);

  if (recentError) {
    throw new Error(recentError.message);
  }

  const recentVideos = ((recentData ?? []) as Record<string, unknown>[]).map(normalizeVideoRow);

  if (recentVideos.length >= 8) {
    return { videos: recentVideos, isSampleFallback: false };
  }

  const { data: allTimeData, error: allTimeError } = await supabase
    .from('videos')
    .select('*, profiles:owner_id(id, display_name, avatar_url)')
    .order('view_count', { ascending: false })
    .order('like_count', { ascending: false })
    .limit(24);

  if (allTimeError) {
    throw new Error(allTimeError.message);
  }

  const allTimeVideos = ((allTimeData ?? []) as Record<string, unknown>[]).map(normalizeVideoRow);

  if (recentVideos.length === 0 && allTimeVideos.length === 0) {
    return {
      videos: computeTrendingVideos(SAMPLE_VIDEOS),
      isSampleFallback: true,
    };
  }

  const seen = new Set(recentVideos.map((v) => v.id));
  const combined = [...recentVideos];
  for (const video of allTimeVideos) {
    if (combined.length >= 8) break;
    if (!seen.has(video.id)) {
      seen.add(video.id);
      combined.push(video);
    }
  }

  return { videos: combined, isSampleFallback: false };
}

async function fetchContinueWatching(userId: string): Promise<VideoWithChannel[]> {
  if (!supabase || !userId) return [];

  const { data, error } = await supabase
    .from('watch_history')
    .select('watched_at, videos:video_id(*, profiles:owner_id(id, display_name, avatar_url))')
    .eq('user_id', userId)
    .order('watched_at', { ascending: false })
    .limit(12);

  if (error || !data) return [];

  const list: VideoWithChannel[] = [];
  for (const row of data as Array<{ videos?: Record<string, unknown> | Record<string, unknown>[] | null }>) {
    const rawVideo = Array.isArray(row.videos) ? row.videos[0] : row.videos;
    if (rawVideo && rawVideo.id) {
      list.push(normalizeVideoRow(rawVideo));
    }
  }
  return list;
}

export function useLatestVideos() {
  return useQuery({
    queryKey: videoQueryKeys.latest,
    queryFn: fetchLatestVideos,
    staleTime: 60 * 1000,
  });
}

export function useTrendingVideos() {
  return useQuery({
    queryKey: videoQueryKeys.trending,
    queryFn: fetchTrendingVideos,
    staleTime: 60 * 1000,
  });
}

export function useContinueWatching() {
  const { user } = useAuth();
  return useQuery({
    queryKey: videoQueryKeys.continueWatching(user?.id ?? 'anon'),
    queryFn: () => fetchContinueWatching(user?.id ?? ''),
    enabled: Boolean(user?.id && supabase),
    staleTime: 30 * 1000,
  });
}
