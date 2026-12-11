-- Additive migrations from StreamTube brief (section 3.4)
-- Propose to user and wait for explicit approval before applying.

-- 1) Video duration for the duration badge
alter table public.videos add column if not exists duration_seconds integer;

-- 2) Safe view counter (clients cannot update other people's videos directly)
create or replace function public.increment_view_count(p_video_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.videos set view_count = view_count + 1 where id = p_video_id;
$$;
revoke execute on function public.increment_view_count(uuid) from public;
grant execute on function public.increment_view_count(uuid) to anon, authenticated;

-- 3) Public subscriber count (subscriptions rows are private)
create or replace function public.channel_subscriber_count(p_channel_id uuid)
returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from public.subscriptions where channel_id = p_channel_id;
$$;
revoke execute on function public.channel_subscriber_count(uuid) from public;
grant execute on function public.channel_subscriber_count(uuid) to anon, authenticated;
