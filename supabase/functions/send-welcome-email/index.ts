import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import nodemailer from 'npm:nodemailer@6.9.16';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const DEFAULT_DAILY_CAP = 100;
const WELCOME_EVENT_TYPE = 'welcome_email_sent';
const CLAIM_EVENT_TYPE = 'welcome_email_claimed';
const FAILED_EVENT_TYPE = 'welcome_email_failed';

// Postgres unique-constraint violation code
const PG_UNIQUE_VIOLATION = '23505';

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function resolveSiteUrl(req: Request, requestedSiteUrl?: unknown): string {
  const configuredSiteUrl = Deno.env.get('SITE_URL')?.trim();
  const originHeader = req.headers.get('origin')?.trim();

  // Priority order: server-configured SITE_URL secret > request Origin header >
  // browser-supplied hint in the request body. The server value always wins.
  for (const candidate of [
    configuredSiteUrl ?? '',
    originHeader ?? '',
    typeof requestedSiteUrl === 'string' ? requestedSiteUrl.trim() : '',
  ]) {
    if (!candidate) continue;
    try {
      const parsed = new URL(candidate);
      if (
        parsed.protocol === 'https:' ||
        (parsed.protocol === 'http:' && parsed.hostname === 'localhost')
      ) {
        return parsed.origin;
      }
    } catch {
      // ignore invalid candidates
    }
  }

  // No valid URL found — return empty string; callers must handle this gracefully.
  // We deliberately omit a hardcoded fallback so a misconfigured SITE_URL secret
  // surfaces as an obviously wrong link rather than silently pointing elsewhere.
  return '';
}

function sanitizeDisplayName(raw: string): string {
  const cleaned = raw.replace(/[\r\n]+/g, ' ').trim();
  return cleaned.slice(0, 60) || 'there';
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ sent: false, reason: 'method_not_allowed' }, 405);
  }

  // ── Environment ──────────────────────────────────────────────────────────
  const supabaseUrl = Deno.env.get('SUPABASE_URL')?.trim();
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim();
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ sent: false, reason: 'server_misconfigured' }, 200);
  }

  // ── Verify caller JWT ─────────────────────────────────────────────────────
  const authHeader = req.headers.get('authorization') ?? '';
  const jwtMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  const jwt = jwtMatch?.[1]?.trim();
  if (!jwt) {
    return jsonResponse({ sent: false, reason: 'unauthorized' }, 401);
  }

  let requestedSiteUrl: unknown;
  try {
    const body = (await req.json()) as { siteUrl?: unknown };
    requestedSiteUrl = body?.siteUrl;
  } catch {
    requestedSiteUrl = undefined;
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Recipient is derived from the verified server-side user record — never from the client.
  const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(jwt);
  const user = authData?.user;
  if (authError || !user) {
    return jsonResponse({ sent: false, reason: 'unauthorized' }, 401);
  }

  const isConfirmed = Boolean(user.email && (user.email_confirmed_at || user.confirmed_at));
  if (!isConfirmed || !user.email) {
    return jsonResponse({ sent: false, reason: 'email_not_confirmed' }, 200);
  }

  const gmailUser = Deno.env.get('GMAIL_USER')?.trim();
  const gmailAppPassword = Deno.env.get('GMAIL_APP_PASSWORD')?.trim();
  if (!gmailUser || !gmailAppPassword) {
    return jsonResponse({ sent: false, reason: 'smtp_not_configured' }, 200);
  }

  // ── Fast path: already sent ───────────────────────────────────────────────
  // This avoids hitting the unique index on every repeated call from already-sent users.
  const { data: existingSent, error: existingErr } = await supabaseAdmin
    .from('activity_events')
    .select('id')
    .eq('user_id', user.id)
    .eq('event_type', WELCOME_EVENT_TYPE)
    .limit(1);

  if (existingErr) {
    return jsonResponse({ sent: false, reason: 'check_failed' }, 200);
  }
  if (existingSent && existingSent.length > 0) {
    return jsonResponse({ sent: false, reason: 'already_sent' }, 200);
  }

  // ── Daily global send cap ─────────────────────────────────────────────────
  const parsedCap = Number(Deno.env.get('WELCOME_EMAIL_DAILY_CAP') ?? DEFAULT_DAILY_CAP);
  const dailyCap = Number.isFinite(parsedCap) && parsedCap > 0 ? parsedCap : DEFAULT_DAILY_CAP;
  const now = new Date();
  const utcDayStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  ).toISOString();

  // Count CLAIMS, not only sent rows: a claim exists from the moment a send starts until it
  // fails (then it is deleted), so in-flight sends are counted too.
  const countClaimsToday = () =>
    supabaseAdmin
      .from('activity_events')
      .select('id', { count: 'exact', head: true })
      .eq('event_type', CLAIM_EVENT_TYPE)
      .gte('created_at', utcDayStart);

  const { count: claimsTodayCount, error: capErr } = await countClaimsToday();

  if (capErr) {
    return jsonResponse({ sent: false, reason: 'cap_check_failed' }, 200);
  }
  if ((claimsTodayCount ?? 0) >= dailyCap) {
    return jsonResponse({ sent: false, reason: 'daily_cap_reached' }, 200);
  }

  // ── Atomic claim ──────────────────────────────────────────────────────────
  // Insert the claim row FIRST. The unique partial index on (user_id) WHERE
  // event_type = 'welcome_email_claimed' means only one concurrent request can
  // succeed. Any second request — including one arriving 60 ms later — will get
  // a 23505 unique-violation and return immediately without sending.
  const { error: claimErr } = await supabaseAdmin.from('activity_events').insert({
    user_id: user.id,
    event_type: CLAIM_EVENT_TYPE,
    detail: { status: 'claiming' },
  });

  if (claimErr) {
    if ((claimErr as { code?: string }).code === PG_UNIQUE_VIOLATION) {
      return jsonResponse({ sent: false, reason: 'already_in_progress_or_sent' }, 200);
    }
    // Unexpected DB error — fail softly
    return jsonResponse({ sent: false, reason: 'claim_failed' }, 200);
  }

  // Re-check the cap now that our claim is counted. Concurrent signups each see the others'
  // claims, so a burst can at worst over-reject, never over-send.
  const { count: claimsAfterCount, error: recapErr } = await countClaimsToday();
  if (recapErr || (claimsAfterCount ?? 0) > dailyCap) {
    await supabaseAdmin
      .from('activity_events')
      .delete()
      .eq('user_id', user.id)
      .eq('event_type', CLAIM_EVENT_TYPE);
    return jsonResponse(
      { sent: false, reason: recapErr ? 'cap_check_failed' : 'daily_cap_reached' },
      200,
    );
  }

  // ── Fetch display name ────────────────────────────────────────────────────
  const { data: profileRow } = await supabaseAdmin
    .from('profiles')
    .select('display_name')
    .eq('id', user.id)
    .maybeSingle();

  const rawName =
    (typeof profileRow?.display_name === 'string' && profileRow.display_name) ||
    (typeof user.user_metadata?.name === 'string' && user.user_metadata.name) ||
    user.email.split('@')[0] ||
    'there';

  const displayName = sanitizeDisplayName(rawName);
  const siteUrl = resolveSiteUrl(req, requestedSiteUrl);

  const siteLine = siteUrl
    ? `Visit the site: ${siteUrl}`
    : 'Visit StreamTube to get started.';

  const plainTextBody = [
    `Hi ${displayName},`,
    '',
    `Welcome to StreamTube. ${siteLine}`,
    '',
    'You received this email because you signed up for StreamTube.',
  ].join('\n');

  // ── SMTP dispatch ─────────────────────────────────────────────────────────
  try {
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: gmailUser, pass: gmailAppPassword },
      // Fail fast: a hung SMTP connection must reject (releasing the claim in the catch below)
      // instead of waiting for nodemailer's multi-minute defaults.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });

    await transporter.sendMail({
      from: `StreamTube <${gmailUser}>`,
      to: user.email,
      subject: 'Welcome to StreamTube',
      text: plainTextBody,
    });

    // Record the permanent send. Ignore a 23505 here — it means the unique partial
    // index on welcome_email_sent fired, which is exactly the safety net we want.
    const { error: sentInsertErr } = await supabaseAdmin.from('activity_events').insert({
      user_id: user.id,
      event_type: WELCOME_EVENT_TYPE,
      detail: { provider: 'gmail_smtp' },
    });
    if (sentInsertErr && (sentInsertErr as { code?: string }).code !== PG_UNIQUE_VIOLATION) {
      // The email already went out, so still report success; surface the bookkeeping failure in logs.
      console.error('welcome email sent but recording it failed:', sentInsertErr.message);
    }

    return jsonResponse({ sent: true }, 200);
  } catch {
    // SMTP failed: delete the claim row so a later manual retry can try again.
    // Then record the failure for observability. Never throw — mail must not block sign-up.
    await supabaseAdmin
      .from('activity_events')
      .delete()
      .eq('user_id', user.id)
      .eq('event_type', CLAIM_EVENT_TYPE);

    await supabaseAdmin.from('activity_events').insert({
      user_id: user.id,
      event_type: FAILED_EVENT_TYPE,
      detail: { reason: 'smtp_error' },
    });

    return jsonResponse({ sent: false, reason: 'send_failed' }, 200);
  }
});
