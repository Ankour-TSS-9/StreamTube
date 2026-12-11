import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { logActivity } from '../lib/activity';
import { supabase } from '../lib/supabase';
import type { CommentRow } from '../types/database';
import { useAuth } from './useAuth';
import { isSampleVideoId } from './useWatch';

const PAGE_SIZE = 20;

export interface CommentsPage {
  comments: CommentRow[];
  totalCount: number;
  nextOffset: number | null;
}

export const commentQueryKeys = {
  list: (videoId: string) => ['comments', videoId] as const,
};

function normalizeComment(raw: Record<string, unknown>): CommentRow {
  const profileRaw = raw.profiles as
    | { id: string; display_name: string; avatar_url: string | null }
    | Array<{ id: string; display_name: string; avatar_url: string | null }>
    | null
    | undefined;
  const profile = Array.isArray(profileRaw) ? (profileRaw[0] ?? null) : (profileRaw ?? null);

  return {
    id: String(raw.id),
    video_id: String(raw.video_id),
    user_id: String(raw.user_id),
    body: String(raw.body ?? ''),
    created_at: String(raw.created_at ?? ''),
    profiles: profile,
  };
}

export function useComments(videoId: string | undefined) {
  const isSample = isSampleVideoId(videoId);
  return useInfiniteQuery<CommentsPage>({
    queryKey: commentQueryKeys.list(videoId ?? ''),
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const offset = typeof pageParam === 'number' ? pageParam : 0;
      if (isSample || !supabase || !videoId) {
        return { comments: [], totalCount: 0, nextOffset: null };
      }

      const { data, count, error } = await supabase
        .from('comments')
        .select('id, video_id, user_id, body, created_at, profiles:user_id(id, display_name, avatar_url)', {
          count: 'exact',
        })
        .eq('video_id', videoId)
        .order('created_at', { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);

      if (error) throw new Error(error.message);

      const comments = ((data ?? []) as Record<string, unknown>[]).map(normalizeComment);
      const totalCount = count ?? comments.length;
      const loadedSoFar = offset + comments.length;

      return {
        comments,
        totalCount,
        nextOffset: loadedSoFar < totalCount ? loadedSoFar : null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextOffset,
    enabled: Boolean(videoId),
    staleTime: 20 * 1000,
  });
}

export function useAddComment(videoId: string) {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: string) => {
      if (!supabase || !user) {
        throw new Error('Sign in required to post a comment.');
      }
      if (isSampleVideoId(videoId)) {
        throw new Error('Comments are disabled on sample preview videos.');
      }

      const { data, error } = await supabase
        .from('comments')
        .insert({
          video_id: videoId,
          user_id: user.id,
          body: body.trim(),
        })
        .select('id, video_id, user_id, body, created_at, profiles:user_id(id, display_name, avatar_url)')
        .single();

      if (error) throw new Error(error.message);

      logActivity(user.id, 'comment', { video_id: videoId });
      return normalizeComment(data as Record<string, unknown>);
    },
    onMutate: async (body) => {
      if (!user) return undefined;
      const key = commentQueryKeys.list(videoId);
      await queryClient.cancelQueries({ queryKey: key });

      const previous = queryClient.getQueryData<InfiniteData<CommentsPage>>(key);
      const optimisticComment: CommentRow = {
        id: `optimistic-${Date.now()}`,
        video_id: videoId,
        user_id: user.id,
        body: body.trim(),
        created_at: new Date().toISOString(),
        profiles: {
          id: user.id,
          display_name: profile?.display_name ?? user.email?.split('@')[0] ?? 'You',
          avatar_url: profile?.avatar_url ?? null,
        },
      };

      queryClient.setQueryData<InfiniteData<CommentsPage>>(key, (old) => {
        if (!old || old.pages.length === 0) {
          return {
            pageParams: [0],
            pages: [{ comments: [optimisticComment], totalCount: 1, nextOffset: null }],
          };
        }
        const [first, ...rest] = old.pages;
        return {
          ...old,
          pages: [
            {
              ...first!,
              comments: [optimisticComment, ...first!.comments],
              totalCount: first!.totalCount + 1,
            },
            ...rest.map((page) => ({ ...page, totalCount: page.totalCount + 1 })),
          ],
        };
      });

      return { previous, key };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(context.key, context.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: commentQueryKeys.list(videoId) });
    },
  });
}

export function useDeleteComment(videoId: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (commentId: string) => {
      if (!supabase || !user) {
        throw new Error('Sign in required to delete a comment.');
      }
      const { error } = await supabase
        .from('comments')
        .delete()
        .eq('id', commentId)
        .eq('user_id', user.id);

      if (error) throw new Error(error.message);
      return commentId;
    },
    onMutate: async (commentId) => {
      const key = commentQueryKeys.list(videoId);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<InfiniteData<CommentsPage>>(key);

      queryClient.setQueryData<InfiniteData<CommentsPage>>(key, (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            comments: page.comments.filter((c) => c.id !== commentId),
            totalCount: Math.max(0, page.totalCount - 1),
          })),
        };
      });

      return { previous, key };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(context.key, context.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: commentQueryKeys.list(videoId) });
    },
  });
}
