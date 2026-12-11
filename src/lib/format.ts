/**
 * Formats a count compactly, e.g. 1200 -> "1.2K", 3400000 -> "3.4M".
 */
export function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '0';
  if (value < 1000) return String(Math.floor(value));

  const units = [
    { threshold: 1_000_000_000, suffix: 'B' },
    { threshold: 1_000_000, suffix: 'M' },
    { threshold: 1_000, suffix: 'K' },
  ];

  for (const unit of units) {
    if (value >= unit.threshold) {
      const scaled = value / unit.threshold;
      const formatted = scaled >= 100 ? Math.floor(scaled).toString() : scaled.toFixed(1).replace(/\.0$/, '');
      return `${formatted}${unit.suffix}`;
    }
  }

  return String(Math.floor(value));
}

export function formatViews(count: number): string {
  const safe = Number.isFinite(count) && count >= 0 ? Math.floor(count) : 0;
  if (safe === 1) return '1 view';
  if (safe < 1000) return `${safe} views`;
  return `${formatCompactNumber(safe)} views`;
}

/**
 * Formats an ISO timestamp or Date relative to `now` (e.g. "3 days ago").
 */
export function formatRelativeTime(dateInput: string | Date, now: Date = new Date()): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '';

  const diffSeconds = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000));
  if (diffSeconds < 45) return 'just now';

  const intervals: Array<{ seconds: number; label: string }> = [
    { seconds: 31_536_000, label: 'year' },
    { seconds: 2_592_000, label: 'month' },
    { seconds: 604_800, label: 'week' },
    { seconds: 86_400, label: 'day' },
    { seconds: 3_600, label: 'hour' },
    { seconds: 60, label: 'minute' },
  ];

  for (const interval of intervals) {
    const count = Math.floor(diffSeconds / interval.seconds);
    if (count >= 1) {
      return `${count} ${interval.label}${count === 1 ? '' : 's'} ago`;
    }
  }

  return 'just now';
}

/**
 * Formats duration in seconds as m:ss or h:mm:ss.
 */
export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return '';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function getYear(dateInput: string | Date): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '';
  return String(date.getFullYear());
}

export function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  const parts = trimmed.split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const second = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? '' : '';
  return (first + second).toUpperCase() || '?';
}

export function deriveFallbackDisplayName(
  user: { user_metadata?: { name?: unknown }; email?: string | null } | null,
): string {
  if (!user) return 'User';
  const metaName =
    typeof user.user_metadata?.name === 'string' ? user.user_metadata.name.trim() : '';
  if (metaName) return metaName;
  const emailPrefix = user.email?.split('@')[0]?.trim();
  return emailPrefix || 'User';
}
