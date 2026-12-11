# StreamTube

A dark, cinematic video-sharing web app. Anyone can browse and watch. Signed-in users can upload, like, comment, subscribe, and keep a watch history. Includes an ElevenLabs voice assistant and a welcome email via Gmail SMTP.

**Stack:** Vite · React 18 · TypeScript · Tailwind CSS · React Router · TanStack Query · Zod · Supabase · Vitest

---

## Local development

### Prerequisites

- Node.js 22+
- An existing Supabase project (ref `xshqgrlawxhonjslbrki`)

### 1. Install dependencies

```powershell
npm install
```

### 2. Set environment variables

Copy `.env.example` to `.env.local` and fill in your values:

```powershell
Copy-Item .env.example .env.local
```

| Variable | Where to find it |
|---|---|
| `VITE_SUPABASE_URL` | Supabase dashboard → Project Settings → API → Project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase dashboard → Project Settings → API → `anon` public key |

`.env.local` is git-ignored and must never be committed.

### 3. Start the dev server

```powershell
npm run dev
```

App runs at `http://localhost:5173`.

### Other scripts

| Command | Purpose |
|---|---|
| `npm run build` | Production build to `dist/` |
| `npm run typecheck` | TypeScript type check (no emit) |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests (single run) |
| `npm run test:watch` | Vitest in watch mode |
| `npm run preview` | Preview the production build locally |

---

## Welcome email — Edge Function setup

The `send-welcome-email` Supabase Edge Function sends a plain-text welcome email via Gmail SMTP when a new user signs up.

### Step 1 — Create a Gmail App Password

1. Sign in to the sending Gmail account (`ankourtss9@gmail.com`).
2. Go to [myaccount.google.com/security](https://myaccount.google.com/security) and confirm **2-Step Verification** is on.
3. Go to [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords).
4. Enter the app name `StreamTube` and click **Create**.
5. Copy the 16-character password shown — it appears only once.

> **Limitation:** Personal Gmail caps at roughly 500 sends/day and messages may land in spam. For higher volume, switch to a transactional service (e.g. Resend) with a custom domain.

### Step 2 — Install the Supabase CLI

```powershell
npm install -g supabase
```

Confirm:

```powershell
supabase --version
```

### Step 3 — Log in and link the project

```powershell
supabase login
```

```powershell
supabase link --project-ref xshqgrlawxhonjslbrki
```

Enter your database password when prompted.

### Step 4 — Set secrets

Run each command separately and type or paste the value yourself — do not share secrets in chat or commit them to source control.

```powershell
supabase secrets set GMAIL_USER=ankourtss9@gmail.com
```

```powershell
supabase secrets set GMAIL_APP_PASSWORD=your-16-char-app-password
```

```powershell
supabase secrets set SITE_URL=https://your-vercel-domain.vercel.app
```

The `SITE_URL` secret controls the site link in the email body. Set it to your production URL before deploying. Confirm all three secrets are saved (values are hidden):

```powershell
supabase secrets list
```

### Step 5 — Deploy the function

```powershell
supabase functions deploy send-welcome-email --project-ref xshqgrlawxhonjslbrki
```

### Step 6 — Smoke test

Sign up with a new account in the running dev app. Within a few seconds check:

- The inbox for a "Welcome to StreamTube" email.
- Supabase dashboard → Table Editor → `activity_events` for a row with `event_type = 'welcome_email_sent'`.

If the email does not arrive, look for a `welcome_email_failed` row in `activity_events` and verify the secrets with `supabase secrets list`.

---

## Vercel deployment

### 1. Build settings (Vercel dashboard)

| Setting | Value |
|---|---|
| Framework preset | Vite |
| Build command | `npm run build` |
| Output directory | `dist` |
| Install command | `npm install` |

### 2. Environment variables (Vercel dashboard → Settings → Environment Variables)

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Your Supabase `anon` key |

### 3. SPA routing

`vercel.json` at the repo root rewrites all non-asset paths to `index.html` so deep links like `/watch/:id` work correctly. It is already committed.

### 4. After first deploy

- Copy the production URL (e.g. `https://streamtube-abc.vercel.app`).
- In Supabase dashboard → Authentication → URL Configuration:
  - Set **Site URL** to your production URL.
  - Add `https://your-vercel-domain.vercel.app/**` to **Redirect URLs**.
  - Remove the five stale Lovable redirect URLs.
- Update the `SITE_URL` Edge Function secret: `supabase secrets set SITE_URL=https://your-vercel-domain.vercel.app`
- Re-deploy the Edge Function: `supabase functions deploy send-welcome-email --project-ref xshqgrlawxhonjslbrki`
- In the ElevenLabs dashboard, open the **StreamTube Assistant** agent → **Widget** tab and add the production domain to the allowed origins if required.
- Turn **Confirm email** ON in Supabase dashboard → Authentication → Providers → Email.

---

## Pre-launch checklist

- [ ] Supabase Site URL and redirect URLs updated, stale Lovable URLs removed
- [ ] `SITE_URL` Edge Function secret set to production URL
- [ ] Edge Function redeployed after secret change
- [ ] `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` set in Vercel
- [ ] Supabase "Confirm email" turned ON
- [ ] ElevenLabs agent allow-list updated with production domain
- [ ] Smoke-tested: sign up, upload video, watch, like, comment, subscribe, check Library and Settings
- [ ] Welcome email arrives and `activity_events` row is present
- [ ] `.env.local` is not in the GitHub repo (`git ls-files .env.local` returns nothing)

---

## Project structure

```
src/
  components/      Shared UI, layout, video, voice, comment components
  hooks/           React hooks (auth, videos, watch, upload, account, subscriptions)
  lib/             Supabase client, formatters, validators, query client, helpers
  pages/           Route-level page components
  styles/          CSS variables (tokens.css) and global styles (index.css)
  types/           TypeScript database types
  test/            Vitest + RTL unit tests
supabase/
  functions/       Edge Functions (send-welcome-email)
  migrations/      Applied SQL migrations
docs/
  master-brief.md  Full project specification and working rules
```
