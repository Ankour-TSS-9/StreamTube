import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  buildStorageObjectPath,
  extractStoragePathFromPublicUrl,
  resolveContentType,
} from '../lib/media';
import { SAMPLE_VIDEOS } from '../lib/sampleData';
import { supabase } from '../lib/supabase';
import type { Profile, VideoCategory, VideoWithChannel } from '../types/database';
import { useAuth } from './useAuth';
import { subscriptionQueryKeys } from './useSubscription';
import { videoQueryKeys } from './useVideos';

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

export function useMyWatchHistory() {
  const { user } = useAuth();
  return useQuery<VideoWithChannel[]>({
    queryKey: ['library', user?.id ?? 'anon', 'history'],
    queryFn: async () => {
      if (!supabase || !user) return [];
      const { data, error } = await supabase
        .from('watch_history')
        .select('watched_at, videos:video_id(*, profiles:owner_id(id, display_name, avatar_url))')
        .eq('user_id', user.id)
        .order('watched_at', { ascending: false })
        .limit(40);

      if (error) throw new Error(error.message);
      const list: VideoWithChannel[] = [];
      for (const row of (data ?? []) as Array<{
        videos?: Record<string, unknown> | Record<string, unknown>[] | null;
      }>) {
        const rawVideo = Array.isArray(row.videos) ? row.videos[0] : row.videos;
        if (rawVideo?.id) list.push(normalizeVideoRow(rawVideo));
      }
      return list;
    },
    enabled: Boolean(supabase && user),
    staleTime: 20 * 1000,
  });
}

export function useClearWatchHistory() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!supabase || !user) throw new Error('Sign in required.');
      const { error } = await supabase.from('watch_history').delete().eq('user_id', user.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      if (!user) return;
      queryClient.setQueryData(['library', user.id, 'history'], []);
      queryClient.setQueryData(videoQueryKeys.continueWatching(user.id), []);
    },
  });
}

export function useMyUploads() {
  const { user } = useAuth();
  return useQuery<VideoWithChannel[]>({
    queryKey: ['library', user?.id ?? 'anon', 'uploads'],
    queryFn: async () => {
      if (!supabase || !user) return [];
      const { data, error } = await supabase
        .from('videos')
        .select('*, profiles:owner_id(id, display_name, avatar_url)')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);
      return ((data ?? []) as Record<string, unknown>[]).map(normalizeVideoRow);
    },
    enabled: Boolean(supabase && user),
    staleTime: 20 * 1000,
  });
}

export function useUpdateVideo() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      videoId: string;
      title: string;
      description: string;
      category: VideoCategory;
    }) => {
      if (!supabase || !user) throw new Error('Sign in required.');
      const { error } = await supabase
        .from('videos')
        .update({
          title: input.title.trim(),
          description: input.description.trim(),
          category: input.category,
        })
        .eq('id', input.videoId)
        .eq('owner_id', user.id);

      if (error) throw new Error(error.message);
    },
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({ queryKey: videoQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: videoQueryKeys.detail(vars.videoId) });
      if (user) {
        void queryClient.invalidateQueries({ queryKey: ['library', user.id, 'uploads'] });
      }
    },
  });
}

export function useDeleteVideo() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (video: Pick<VideoWithChannel, 'id' | 'video_url' | 'thumbnail_url'>) => {
      if (!supabase || !user) throw new Error('Sign in required.');
      const { error } = await supabase
        .from('videos')
        .delete()
        .eq('id', video.id)
        .eq('owner_id', user.id);

      if (error) throw new Error(error.message);

      const videoPath = extractStoragePathFromPublicUrl(video.video_url, 'videos');
      if (videoPath) {
        await supabase.storage
          .from('videos')
          .remove([videoPath])
          .catch(() => undefined);
      }

      const thumbPath = extractStoragePathFromPublicUrl(video.thumbnail_url, 'thumbnails');
      if (thumbPath) {
        await supabase.storage
          .from('thumbnails')
          .remove([thumbPath])
          .catch(() => undefined);
      }
    },
    onSuccess: (_data, video) => {
      void queryClient.invalidateQueries({ queryKey: videoQueryKeys.all });
      void queryClient.removeQueries({ queryKey: videoQueryKeys.detail(video.id) });
      if (user) {
        void queryClient.invalidateQueries({ queryKey: ['library', user.id] });
      }
    },
  });
}

export interface SubscriptionsFeedData {
  channels: Profile[];
  videos: VideoWithChannel[];
}

export function useSubscriptionsFeed() {
  const { user } = useAuth();
  return useQuery<SubscriptionsFeedData>({
    queryKey: subscriptionQueryKeys.mine(user?.id ?? 'anon'),
    queryFn: async () => {
      if (!supabase || !user) return { channels: [], videos: [] };

      const { data: subRows, error: subError } = await supabase
        .from('subscriptions')
        .select('channel_id, profiles:channel_id(id, display_name, avatar_url, created_at)')
        .eq('subscriber_id', user.id)
        .order('created_at', { ascending: false });

      if (subError) throw new Error(subError.message);

      const channels: Profile[] = [];
      const channelIds: string[] = [];

      for (const row of (subRows ?? []) as Array<{
        channel_id: string;
        profiles?: Profile | Profile[] | null;
      }>) {
        channelIds.push(row.channel_id);
        const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
        if (prof) channels.push(prof);
      }

      if (channelIds.length === 0) {
        return { channels: [], videos: [] };
      }

      const { data: videoRows, error: vidError } = await supabase
        .from('videos')
        .select('*, profiles:owner_id(id, display_name, avatar_url)')
        .in('owner_id', channelIds)
        .order('created_at', { ascending: false })
        .limit(40);

      if (vidError) throw new Error(vidError.message);

      return {
        channels,
        videos: ((videoRows ?? []) as Record<string, unknown>[]).map(normalizeVideoRow),
      };
    },
    enabled: Boolean(supabase && user),
    staleTime: 30 * 1000,
  });
}

export interface ChannelPageData {
  profile: Profile | null;
  videos: VideoWithChannel[];
  isSample: boolean;
}

export function useChannelData(channelId: string | undefined) {
  return useQuery<ChannelPageData>({
    queryKey: videoQueryKeys.channel(channelId ?? ''),
    queryFn: async () => {
      if (!channelId) return { profile: null, videos: [], isSample: false };

      if (channelId.startsWith('sample-channel-')) {
        const sampleVideos = SAMPLE_VIDEOS.filter((v) => v.owner_id === channelId);
        const first = sampleVideos[0]?.profiles;
        return {
          profile: first
            ? {
                id: first.id,
                display_name: first.display_name,
                avatar_url: first.avatar_url,
                created_at: sampleVideos[0]?.created_at ?? '',
              }
            : null,
          videos: sampleVideos,
          isSample: true,
        };
      }

      if (!supabase) return { profile: null, videos: [], isSample: false };

      const [{ data: profileData, error: profError }, { data: videoData, error: vidError }] =
        await Promise.all([
          supabase
            .from('profiles')
            .select('id, display_name, avatar_url, created_at')
            .eq('id', channelId)
            .maybeSingle(),
          supabase
            .from('videos')
            .select('*, profiles:owner_id(id, display_name, avatar_url)')
            .eq('owner_id', channelId)
            .order('created_at', { ascending: false }),
        ]);

      if (profError) throw new Error(profError.message);
      if (vidError) throw new Error(vidError.message);

      return {
        profile: (profileData as Profile | null) ?? null,
        videos: ((videoData ?? []) as Record<string, unknown>[]).map(normalizeVideoRow),
        isSample: false,
      };
    },
    enabled: Boolean(channelId),
    staleTime: 30 * 1000,
  });
}

export function useUpdateProfile() {
  const { user, refreshProfile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      displayName: string;
      avatarFile?: File | null;
      currentAvatarUrl?: string | null;
    }) => {
      if (!supabase || !user) throw new Error('Sign in required.');

      let nextAvatarUrl = input.currentAvatarUrl ?? null;

      if (input.avatarFile) {
        const avatarPath = buildStorageObjectPath(user.id, input.avatarFile.name);
        const { error: uploadError } = await supabase.storage
          .from('avatars')
          .upload(avatarPath, input.avatarFile, {
            contentType: resolveContentType(input.avatarFile),
            upsert: false,
          });

        if (uploadError) {
          throw new Error(uploadError.message);
        }

        nextAvatarUrl = supabase.storage.from('avatars').getPublicUrl(avatarPath).data.publicUrl;

        const oldPath = extractStoragePathFromPublicUrl(input.currentAvatarUrl, 'avatars');
        if (oldPath) {
          await supabase.storage
            .from('avatars')
            .remove([oldPath])
            .catch(() => undefined);
        }
      }

      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          display_name: input.displayName.trim(),
          avatar_url: nextAvatarUrl,
        })
        .eq('id', user.id);

      if (updateError) throw new Error(updateError.message);
    },
    onSuccess: async () => {
      await refreshProfile();
      if (user) {
        void queryClient.invalidateQueries({ queryKey: videoQueryKeys.channel(user.id) });
      }
      void queryClient.invalidateQueries({ queryKey: videoQueryKeys.all });
    },
  });
}
