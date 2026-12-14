-- 0003: records media URL constraints ALREADY APPLIED to the live project (2026-12-13).
-- Video, thumbnail and avatar URLs must point into the owner's own folder of this
-- project's public storage buckets. Blocks tracking-pixel / third-party URLs.
-- NOTE: the project host is part of each constraint. If the Supabase project or the
-- storage domain ever changes, update these three constraints.
-- Safe to re-run: each constraint is dropped if present, then re-added.

alter table public.videos drop constraint if exists videos_video_url_own_storage;
alter table public.videos
  add constraint videos_video_url_own_storage check (
    video_url like 'https://xshqgrlawxhonjslbrki.supabase.co/storage/v1/object/public/videos/' || owner_id::text || '/%'
  );

alter table public.videos drop constraint if exists videos_thumbnail_url_own_storage;
alter table public.videos
  add constraint videos_thumbnail_url_own_storage check (
    thumbnail_url is null or
    thumbnail_url like 'https://xshqgrlawxhonjslbrki.supabase.co/storage/v1/object/public/thumbnails/' || owner_id::text || '/%'
  );

alter table public.profiles drop constraint if exists profiles_avatar_url_own_storage;
alter table public.profiles
  add constraint profiles_avatar_url_own_storage check (
    avatar_url is null or
    avatar_url like 'https://xshqgrlawxhonjslbrki.supabase.co/storage/v1/object/public/avatars/' || id::text || '/%'
  );
