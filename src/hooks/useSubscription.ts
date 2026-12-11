import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuth } from './useAuth';

export const subscriptionQueryKeys = {
  count: (channelId: string) => ['channel-subscriber-count', channelId] as const,
  isSubscribed: (channelId: string, userId: string) =>
    ['is-subscribed', channelId, userId] as const,
  mine: (userId: string) => ['my-subscriptions', userId] as const,
};

export function useChannelSubscriberCount(channelId: string | undefined, isSample = false) {
  return useQuery<number>({
    queryKey: subscriptionQueryKeys.count(channelId ?? ''),
    queryFn: async () => {
      if (isSample || !supabase || !channelId) return 0;
      const { data, error } = await supabase.rpc('channel_subscriber_count', {
        p_channel_id: channelId,
      });
      if (error) throw new Error(error.message);
      return Number(data ?? 0);
    },
    enabled: Boolean(channelId && !isSample && supabase),
    staleTime: 30 * 1000,
  });
}

export function useIsSubscribed(channelId: string | undefined, isSample = false) {
  const { user } = useAuth();
  return useQuery<boolean>({
    queryKey: subscriptionQueryKeys.isSubscribed(channelId ?? '', user?.id ?? 'anon'),
    queryFn: async () => {
      if (isSample || !supabase || !user || !channelId || user.id === channelId) return false;
      const { data, error } = await supabase
        .from('subscriptions')
        .select('channel_id')
        .eq('subscriber_id', user.id)
        .eq('channel_id', channelId)
        .maybeSingle();

      if (error) throw new Error(error.message);
      return Boolean(data);
    },
    enabled: Boolean(
      !isSample && supabase && user && channelId && user.id !== channelId,
    ),
    staleTime: 30 * 1000,
  });
}

export function useToggleSubscription(channelId: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (currentlySubscribed: boolean) => {
      if (!supabase || !user) {
        throw new Error('Sign in required to subscribe.');
      }
      if (user.id === channelId) {
        throw new Error('You cannot subscribe to your own channel.');
      }

      if (currentlySubscribed) {
        const { error } = await supabase
          .from('subscriptions')
          .delete()
          .eq('subscriber_id', user.id)
          .eq('channel_id', channelId);
        if (error) throw new Error(error.message);
        return false;
      }

      const { error } = await supabase.from('subscriptions').insert({
        subscriber_id: user.id,
        channel_id: channelId,
      });
      if (error) throw new Error(error.message);
      return true;
    },
    onMutate: async (currentlySubscribed) => {
      if (!user) return undefined;
      const subKey = subscriptionQueryKeys.isSubscribed(channelId, user.id);
      const countKey = subscriptionQueryKeys.count(channelId);

      await Promise.all([
        queryClient.cancelQueries({ queryKey: subKey }),
        queryClient.cancelQueries({ queryKey: countKey }),
      ]);

      const prevSub = queryClient.getQueryData<boolean>(subKey);
      const prevCount = queryClient.getQueryData<number>(countKey);

      const nextSub = !currentlySubscribed;
      queryClient.setQueryData<boolean>(subKey, nextSub);
      if (typeof prevCount === 'number') {
        queryClient.setQueryData<number>(
          countKey,
          Math.max(0, prevCount + (nextSub ? 1 : -1)),
        );
      }

      return { prevSub, prevCount, subKey, countKey };
    },
    onError: (_err, _vars, context) => {
      if (!context) return;
      if (context.prevSub !== undefined) {
        queryClient.setQueryData(context.subKey, context.prevSub);
      }
      if (context.prevCount !== undefined) {
        queryClient.setQueryData(context.countKey, context.prevCount);
      }
    },
    onSettled: () => {
      if (user) {
        void queryClient.invalidateQueries({
          queryKey: subscriptionQueryKeys.isSubscribed(channelId, user.id),
        });
        void queryClient.invalidateQueries({
          queryKey: subscriptionQueryKeys.mine(user.id),
        });
      }
      void queryClient.invalidateQueries({
        queryKey: subscriptionQueryKeys.count(channelId),
      });
    },
  });
}
