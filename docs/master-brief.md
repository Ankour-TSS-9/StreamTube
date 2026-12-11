# StreamTube — Master Brief

> This is the source of truth for design, routes, behaviour and security.
> Section 3 overrides from the handoff document win over anything here where they conflict.

## 1. What StreamTube is

A video-sharing web app with a restrained, dark, cinematic "Netflix meets YouTube" look. Anyone can browse and watch. Signed-in users can upload videos, like or dislike, comment, subscribe to channels, and keep a watch history. A voice assistant widget (ElevenLabs) answers how-to questions. New users get a welcome email.

## 2. Stack

- Vite + React 18 + TypeScript (strict)
- Tailwind CSS (design tokens in `src/styles/tokens.css`)
- React Router v7
- TanStack Query v5
- Zod
- supabase-js v2
- Vitest + React Testing Library
- Playwright (Phase 7)

## 3. Backend

### Supabase project

- Name: `streamtube`, ref: `xshqgrlawxhonjslbrki`, region: ap-south-1, free plan.
- Never create a new project.

### Tables (public, RLS enabled on all)

**profiles**
- `id` uuid PK → `auth.users.id`
- `display_name` text not null
- `avatar_url` text
- `created_at` timestamptz default now()

**user_private**
- `id` uuid PK → `auth.users.id`
- `phone` text (unused — SMS removed)
- `sms_opt_in` bool default false (unused — SMS removed)
- Policies: select and update only. Use `.update()`, never `.upsert()`.

**videos**
- `id` uuid PK default gen_random_uuid()
- `user_id` uuid → `profiles.id`
- `title` text not null
- `description` text
- `video_url` text not null
- `thumbnail_url` text
- `duration_seconds` int (added in migration 0001)
- `like_count` int default 0 — maintained by trigger, never write from client
- `view_count` int default 0
- `category` text
- `created_at` timestamptz default now()

**video_reactions**
- `user_id` uuid, `video_id` uuid, `reaction` text ('like'|'dislike'), PK (user_id, video_id)

**comments**
- `id` uuid PK, `video_id` uuid, `user_id` uuid, `body` text, `created_at` timestamptz

**subscriptions**
- `subscriber_id` uuid, `channel_id` uuid, PK (subscriber_id, channel_id)

**watch_history**
- `user_id` uuid, `video_id` uuid, `watched_at` timestamptz, PK (user_id, video_id)

**activity_events**
- `id` uuid PK, `user_id` uuid, `event_type` text, `detail` jsonb, `created_at` timestamptz

### Storage buckets

Public read, authenticated writes only into `<user_id>/` folders:
- `videos` — 50 MB limit
- `thumbnails` — 5 MB limit
- `avatars` — 2 MB limit

### Applied migration

`supabase/migrations/0001_video_duration_and_rpcs.sql` — adds `videos.duration_seconds`, functions `increment_view_count(uuid)` and `channel_subscriber_count(uuid)` (security definer, executable by anon + authenticated).

### Key rules

- Never trust the client for recipients, ids or ownership. The server decides.
- Never run SQL against the database without showing the user first and getting approval.
- `user_private`: use `.update()`, never `.upsert()`.
- Never write `like_count` from the client.

## 4. Routes

| Path | Component | Auth |
|---|---|---|
| `/` | Home | Public |
| `/trending` | Trending | Public |
| `/watch/:id` | Watch | Public |
| `/channel/:id` | Channel | Public |
| `/auth` | Auth (sign in / sign up / forgot) | Public (redirect if signed in) |
| `/auth/reset` | AuthReset | Public (password recovery) |
| `/upload` | Upload | Protected |
| `/library` | Library | Protected |
| `/subscriptions` | Subscriptions | Protected |
| `/settings` | Settings | Protected |

## 5. Design tokens

Dark only. All tokens are CSS variables in `src/styles/tokens.css`, mapped into Tailwind.

| Token | Value |
|---|---|
| `--bg` | `#0B0B0C` |
| `--surface` | `#141416` |
| `--surface-alt` | `#1C1C1F` |
| `--border` | `#2A2A2E` |
| `--text` | `#F2F2F3` |
| `--text-muted` | `#9A9AA2` |
| `--accent` | `#C8372D` |

Font: Inter. No neon, glows or loud gradients.

## 6. Phase plan

| Phase | Scope |
|---|---|
| 1 | Foundation: scaffold, tokens, layout shell, routing, Supabase client, sample data |
| 2 | Auth: sign up, sign in, sign out, forgot password, `/auth/reset`, protected routes, activity logging |
| 3 | Browse: home hero, chips, rows, grid, search, trending, video cards |
| 4 | Watch: player, reactions, subscribe, comments, up next, view counter, watch history |
| 5 | Create: upload with progress, library, subscriptions, channel, settings |
| 6 | Extras: ElevenLabs voice widget, `send-welcome-email` Edge Function |
| 7 | Hardening and launch: accessibility, performance, SEO, Playwright e2e, README, Vercel |

## 7. Phase 6 specifics

### ElevenLabs voice widget

- Agent ID: `agent_3501m99tjxfwedasevpsh2s522gq`
- Embed: `<elevenlabs-convai agent-id="...">` + script `https://unpkg.com/@elevenlabs/convai-widget-embed`
- Widget sits above the bottom tab bar on mobile (`bottom-[72px]`), `bottom-6` on desktop.
- Loaded lazily after first paint (rAF + setTimeout).
- Dismissible; dismissal persisted in localStorage.
- Must not break layout on mobile.

### Welcome email Edge Function

- Function name: `send-welcome-email`
- SMTP: Gmail, secrets `GMAIL_USER` and `GMAIL_APP_PASSWORD` (set in Supabase, never in code).
- From address: `ankourtss9@gmail.com`
- Never accept recipient from client. Verify JWT, send only to that user's own confirmed email.
- Send at most once per user (idempotency via `activity_events`).
- Daily global cap (default 100, override via `WELCOME_EMAIL_DAILY_CAP` secret).
- Fail softly: mail failure returns 200 and must never block sign-up.
- Content: greeting with display name, site link, one-line reason. No marketing.

### Overrides (win over everything above)

1. SMS and Twilio removed completely. `phone` and `sms_opt_in` columns remain unused.
2. Welcome email is from Gmail SMTP, secrets `GMAIL_USER` and `GMAIL_APP_PASSWORD`.
3. `/auth/reset` route exists (keep it).
4. Never trust the client for recipients, ids or ownership.

## 8. Other services

- **Vercel Hobby**: deploy as static Vite build with SPA rewrite in `vercel.json`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` env vars in Vercel dashboard.
- **Figma**: https://www.figma.com/design/xFWHsmUJ4wDNB19qiVdPE5 (reference only)

## 9. Pre-launch checklist

1. Turn "Confirm email" ON in Supabase.
2. Route Supabase Auth emails through Gmail SMTP to avoid throttling.
3. Add deployed Vercel URL to Supabase Site URL and redirect URLs; remove 5 stale Lovable URLs.
4. Add Vercel domain to ElevenLabs agent allow-list if needed.
5. Known limitation: `increment_view_count` is callable repeatedly — views can be inflated. Add once-per-viewer-per-day guard later.
6. Supabase "leaked password protection" is Pro-plan only; skip.

## 10. Working rules

- One phase or step at a time. Finish, verify, summarise, stop.
- Never ask the user to paste secrets into chat. Never hardcode or commit secrets.
- PowerShell commands, one at a time, each explained briefly.
- Always report real verification results (typecheck, lint, tests, build).
- Show SQL before running it and wait for approval.
- Ask at most one clarifying question at a time, only if truly blocked.
