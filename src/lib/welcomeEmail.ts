import { supabase } from './supabase';

const CHECKED_PREFIX = 'streamtube_welcome_sent_';

/**
 * Module-level set of user IDs for which a welcome-email HTTP call is currently
 * in flight (or has already completed successfully this session).
 *
 * Keyed by userId and populated SYNCHRONOUSLY before any await, so two calls
 * arriving within the same event-loop turn — React StrictMode double-invoke,
 * signUp + onAuthStateChange firing together, etc. — are both blocked after the
 * first one wins the Set.add() check.
 */
const inFlight = new Set<string>();

function isAlreadySentLocally(userId: string): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      window.localStorage.getItem(`${CHECKED_PREFIX}${userId}`) === '1'
    );
  } catch {
    return false;
  }
}

function markSentLocally(userId: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(`${CHECKED_PREFIX}${userId}`, '1');
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Fires a non-blocking welcome email request for a newly confirmed user.
 *
 * Guarantees at most one HTTP call per user per browser session:
 *   1. localStorage fast-path skips users whose email was already sent in a
 *      prior session.
 *   2. The module-level `inFlight` set is updated SYNCHRONOUSLY before the
 *      first await, so a second call arriving any time after (60 ms later,
 *      React StrictMode re-invoke, auth-state-change racing with signUp, etc.)
 *      is dropped before any network work begins.
 *
 * Never throws and never blocks authentication flows. The recipient address is
 * never sent to the Edge Function — the server derives it from the verified JWT.
 */
export function triggerWelcomeEmail(userId: string): void {
  if (!supabase || !userId) return;

  // localStorage fast-path: already sent in a previous session
  if (isAlreadySentLocally(userId)) return;

  // In-flight guard: synchronous, so two callers in the same microtask queue
  // both run this check before either reaches the first await
  if (inFlight.has(userId)) return;
  inFlight.add(userId);

  const siteUrl = typeof window !== 'undefined' ? window.location.origin : undefined;

  void supabase.functions
    .invoke<{ sent?: boolean; reason?: string }>('send-welcome-email', {
      body: siteUrl ? { siteUrl } : {},
    })
    .then(({ data, error }) => {
      if (error || !data) return;
      if (data.sent === true || data.reason === 'already_sent') {
        markSentLocally(userId);
        // Keep the userId in inFlight permanently — no need to ever retry
      }
      // For any other non-error reason (cap reached, in_progress_or_sent, etc.)
      // we also leave it in inFlight so we don't hammer the function this session.
    })
    .catch(() => {
      // Network / invoke error: remove from inFlight so a future navigation
      // (page reload) can retry, but do NOT retry automatically this session.
      inFlight.delete(userId);
    });
}

/**
 * Exposed for testing only — resets the module-level in-flight set between tests.
 */
export function _resetInFlightForTests(): void {
  inFlight.clear();
}
