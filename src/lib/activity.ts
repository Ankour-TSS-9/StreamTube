import { supabase } from './supabase';

export type ActivityEventType = 'sign_up' | 'login' | 'upload' | 'comment' | 'like';

/**
 * Fire-and-forget activity logger. Never blocks UI flows or logs PII to console.
 */
export function logActivity(
  userId: string,
  eventType: ActivityEventType,
  detail: Record<string, unknown> = {},
): void {
  if (!supabase || !userId) return;

  void Promise.resolve(
    supabase.from('activity_events').insert({
      user_id: userId,
      event_type: eventType,
      detail,
    }),
  )
    .then(() => undefined)
    .catch(() => undefined);
}
