-- 0004: restrict which event types browser clients may log. Apply to the live project, then keep here.
-- System events (welcome_email_*) are written by the Edge Function with the service role,
-- which bypasses RLS, so clients no longer need (or get) the ability to write them.
-- Runs in one transaction so there is never a moment without an INSERT policy.

begin;

drop policy if exists "users log own activity" on public.activity_events;

create policy "users log own activity" on public.activity_events
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and event_type in ('sign_up', 'login', 'upload', 'comment', 'like')
  );

commit;
