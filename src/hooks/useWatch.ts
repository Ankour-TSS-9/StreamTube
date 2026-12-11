import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { logActivity } from '../lib/activity';
import { SAMPLE_VIDEOS } from '../lib/sampleData';
import { supabase } from '../lib/supabase';
import type { ReactionType, VideoWithChannel } from '../types/database';
import { useAuth } from './useAuth';
import { videoQueryKeys } from './useVideos';

export function isSampleVideoId(id: string | undefined): boolean {
  return Boolean(id && id.startsWith('sample-'));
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

async function fetchVideoById(videoId: string): Promise<VideoWithChannel | null> {
  if (isSampleVideoId(videoId)) {
    return SAMPLE_VIDEOS.find((v) => v.id === videoId) ?? null;
  }
  if (!supabase) {
    return SAMPLE_VIDEOS.find((v) => v.id === videoId) ?? null;
  }

  const { data, error } = await supabase
    .from('videos')
    .select('*, profiles:owner_id(id, display_name, avatar_url)')
    .eq('id', videoId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  if (!data) return null;
  return normalizeVideoRow(data as Record<string, unknown>);
}

async function fetchUpNextVideos(currentVideo: VideoWithChannel): Promise<VideoWithChannel[]> {
  if (currentVideo.isSample || !supabase) {
    const others = SAMPLE_VIDEOS.filter((v) => v.id !== currentVideo.id);
    const sameCategory = others.filter((v) => v.category === currentVideo.category);
    const otherCategories = others.filter((v) => v.category !== currentVideo.category);
    return [...sameCategory, ...otherCategories].slice(0, 10);
  }

  const [{ data: sameCatData, error: sameCatErr }, { data: latestData, error: latestErr }] =
    await Promise.all([
      supabase
        .from('videos')
        .select('*, profiles:owner_id(id, display_name, avatar_url)')
        .eq('category', currentVideo.category)
        .neq('id', currentVideo.id)
        .order('created_at', { ascending: false })
        .limit(8),
      supabase
        .from('videos')
        .select('*, profiles:owner_id(id, display_name, avatar_url)')
        .neq('id', currentVideo.id)
        .order('created_at', { ascending: false })
        .limit(12),
    ]);

  if (sameCatErr && latestErr) {
    throw new Error(sameCatErr.message);
  }

  const seen = new Set<string>();
  const combined: VideoWithChannel[] = [];

  for (const row of [...(sameCatData ?? []), ...(latestData ?? [])] as Record<string, unknown>[]) {
    const normalized = normalizeVideoRow(row);
    if (!seen.has(normalized.id)) {
      seen.add(normalized.id);
      combined.push(normalized);
    }
    if (combined.length >= 12) break;
  }

  return combined;
}

export function useVideoDetail(videoId: string | undefined) {
  return useQuery({
    queryKey: videoQueryKeys.detail(videoId ?? ''),
    queryFn: () => fetchVideoById(videoId ?? ''),
    enabled: Boolean(videoId),
    staleTime: 30 * 1000,
  });
}

export function useUpNextVideos(currentVideo: VideoWithChannel | null | undefined) {
  return useQuery({
    queryKey: ['videos', 'up-next', currentVideo?.id ?? ''],
    queryFn: () => fetchUpNextVideos(currentVideo!),
    enabled: Boolean(currentVideo),
    staleTime: 60 * 1000,
  });
}

export const reactionQueryKeys = {
  userReaction: (videoId: string, userId: string) =>
    ['video-reaction', videoId, userId] as const,
};

export function useUserReaction(videoId: string | undefined, enabled = true) {
  const { user } = useAuth();
  return useQuery<ReactionType | null>({
    queryKey: reactionQueryKeys.userReaction(videoId ?? '', user?.id ?? 'anon'),
    queryFn: async () => {
      if (!supabase || !user || !videoId || isSampleVideoId(videoId)) return null;
      const { data, error } = await supabase
        .from('video_reactions')
        .select('reaction')
        .eq('user_id', user.id)
        .eq('video_id', videoId)
        .maybeSingle();

      if (error) throw new Error(error.message);
      return (data?.reaction as ReactionType | undefined) ?? null;
    },
    enabled: Boolean(enabled && supabase && user && videoId && !isSampleVideoId(videoId)),
    staleTime: 30 * 1000,
  });
}

export function useToggleReaction(videoId: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      nextReaction,
      previousReaction,
    }: {
      nextReaction: ReactionType;
      previousReaction: ReactionType | null;
    }) => {
      if (!supabase || !user) {
        throw new Error('Sign in required to react to videos.');
      }
      if (isSampleVideoId(videoId)) {
        throw new Error('Sample preview videos cannot be liked or disliked.');
      }

      if (previousReaction === nextReaction) {
        const { error } = await supabase
          .from('video_reactions')
          .delete()
          .eq('user_id', user.id)
          .eq('video_id', videoId);
        if (error) throw new Error(error.message);
        return null;
      }

      if (previousReaction !== null) {
        const { error } = await supabase
          .from('video_reactions')
          .update({ reaction: nextReaction })
          .eq('user_id', user.id)
          .eq('video_id', videoId);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.from('video_reactions').insert({
          user_id: user.id,
          video_id: videoId,
          reaction: nextReaction,
        });
        if (error) throw new Error(error.message);
      }

      if (nextReaction === 'like') {
        logActivity(user.id, 'like', { video_id: videoId });
      }
      return nextReaction;
    },
    onMutate: async ({ nextReaction, previousReaction }) => {
      if (!user) return undefined;
      const reactionKey = reactionQueryKeys.userReaction(videoId, user.id);
      const detailKey = videoQueryKeys.detail(videoId);

      await Promise.all([
        queryClient.cancelQueries({ queryKey: reactionKey }),
        queryClient.cancelQueries({ queryKey: detailKey }),
      ]);

      const prevReactionCached = queryClient.getQueryData<ReactionType | null>(reactionKey);
      const prevVideoCached = queryClient.getQueryData<VideoWithChannel | null>(detailKey);

      const resolvedNext: ReactionType | null =
        previousReaction === nextReaction ? null : nextReaction;

      let likeDelta = 0;
      if (previousReaction === 'like' && resolvedNext !== 'like') likeDelta = -1;
      else if (previousReaction !== 'like' && resolvedNext === 'like') likeDelta = 1;

      queryClient.setQueryData<ReactionType | null>(reactionKey, resolvedNext);
      if (prevVideoCached) {
        queryClient.setQueryData<VideoWithChannel>(detailKey, {
          ...prevVideoCached,
          like_count: Math.max(0, prevVideoCached.like_count + likeDelta),
        });
      }

      return { prevReactionCached, prevVideoCached, reactionKey, detailKey };
    },
    onError: (_err, _vars, context) => {
      if (!context) return;
      queryClient.setQueryData(context.reactionKey, context.prevReactionCached ?? null);
      if (context.prevVideoCached !== undefined) {
        queryClient.setQueryData(context.detailKey, context.prevVideoCached);
      }
    },
    onSettled: () => {
      if (user) {
        void queryClient.invalidateQueries({
          queryKey: reactionQueryKeys.userReaction(videoId, user.id),
        });
      }
      void queryClient.invalidateQueries({ queryKey: videoQueryKeys.detail(videoId) });
    },
  });
}
