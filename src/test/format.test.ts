import { describe, expect, it } from 'vitest';
import {
  formatCompactNumber,
  formatDuration,
  formatRelativeTime,
  formatViews,
  getInitials,
} from '../lib/format';

describe('formatCompactNumber', () => {
  it('formats small, K, M, and B counts cleanly', () => {
    expect(formatCompactNumber(0)).toBe('0');
    expect(formatCompactNumber(999)).toBe('999');
    expect(formatCompactNumber(1200)).toBe('1.2K');
    expect(formatCompactNumber(10000)).toBe('10K');
    expect(formatCompactNumber(3400000)).toBe('3.4M');
    expect(formatCompactNumber(2000000000)).toBe('2B');
  });

  it('guards negative and invalid numbers', () => {
    expect(formatCompactNumber(-5)).toBe('0');
    expect(formatCompactNumber(Number.NaN)).toBe('0');
  });
});

describe('formatViews', () => {
  it('formats singular, plural, and compact views', () => {
    expect(formatViews(0)).toBe('0 views');
    expect(formatViews(1)).toBe('1 view');
    expect(formatViews(420)).toBe('420 views');
    expect(formatViews(1200)).toBe('1.2K views');
    expect(formatViews(8900000)).toBe('8.9M views');
  });
});

describe('formatRelativeTime', () => {
  const now = new Date('2026-12-10T12:00:00Z');

  it('formats seconds, minutes, hours, days, months, and years', () => {
    expect(formatRelativeTime('2026-12-10T11:59:40Z', now)).toBe('just now');
    expect(formatRelativeTime('2026-12-10T11:55:00Z', now)).toBe('5 minutes ago');
    expect(formatRelativeTime('2026-12-10T11:00:00Z', now)).toBe('1 hour ago');
    expect(formatRelativeTime('2026-12-07T12:00:00Z', now)).toBe('3 days ago');
    expect(formatRelativeTime('2026-11-10T12:00:00Z', now)).toBe('1 month ago');
    expect(formatRelativeTime('2024-12-10T12:00:00Z', now)).toBe('2 years ago');
  });

  it('returns empty string for invalid dates', () => {
    expect(formatRelativeTime('not-a-date', now)).toBe('');
  });
});

describe('formatDuration', () => {
  it('formats seconds into m:ss and h:mm:ss', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(600)).toBe('10:00');
    expect(formatDuration(3661)).toBe('1:01:01');
  });

  it('returns empty string for null or invalid values', () => {
    expect(formatDuration(null)).toBe('');
    expect(formatDuration(undefined)).toBe('');
    expect(formatDuration(-10)).toBe('');
  });
});

describe('getInitials', () => {
  it('extracts initials safely', () => {
    expect(getInitials('Ada Lovelace')).toBe('AL');
    expect(getInitials('StreamTube')).toBe('S');
    expect(getInitials('   ')).toBe('?');
  });
});
