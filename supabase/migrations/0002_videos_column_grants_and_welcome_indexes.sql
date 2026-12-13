-- 0002: records security hardening ALREADY APPLIED to the live project (2026-12-13).
-- Safe to re-run: grants/revokes are idempotent and the indexes use IF NOT EXISTS.

-- 1) videos: clients may only write the columns the app actually uses.
--    view_count and like_count can no longer be set directly through the API.
--    (like_count is maintained by the SECURITY DEFINER trigger sync_like_count;
--     view_count by the SECURITY DEFINER function increment_view_count.)
revoke insert, update on public.videos from anon, authenticated;

grant insert (owner_id, title, description, category, video_url, thumbnail_url, duration_seconds)
  on public.videos to authenticated;

grant update (title, description, category)
  on public.videos to authenticated;

-- 2) activity_events: one claim and one sent row per user, which is what makes
--    the send-welcome-email Edge Function idempotent.
create unique index if not exists activity_events_one_welcome_claim
  on public.activity_events using btree (user_id)
  where (event_type = 'welcome_email_claimed');

create unique index if not exists activity_events_one_welcome_sent
  on public.activity_events using btree (user_id)
  where (event_type = 'welcome_email_sent');
