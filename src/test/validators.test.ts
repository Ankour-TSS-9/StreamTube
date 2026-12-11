import { describe, expect, it } from 'vitest';
import {
  MAX_AVATAR_SIZE_BYTES,
  MAX_THUMBNAIL_SIZE_BYTES,
  MAX_VIDEO_SIZE_BYTES,
  commentSchema,
  sanitizeFilename,
  sanitizeRedirectPath,
  signUpSchema,
  validateAvatarFile,
  validateThumbnailFile,
  validateVideoFile,
  videoMetadataSchema,
} from '../lib/validators';

describe('sanitizeRedirectPath', () => {
  it('allows valid single-slash same-origin paths', () => {
    expect(sanitizeRedirectPath('/upload')).toBe('/upload');
    expect(sanitizeRedirectPath('/watch/abc-123?t=10')).toBe('/watch/abc-123?t=10');
  });

  it('rejects external URLs, protocol-relative URLs, and invalid paths', () => {
    expect(sanitizeRedirectPath('https://evil.example.com')).toBe('/');
    expect(sanitizeRedirectPath('//evil.example.com')).toBe('/');
    expect(sanitizeRedirectPath('/\\evil.example.com')).toBe('/');
    expect(sanitizeRedirectPath('')).toBe('/');
    expect(sanitizeRedirectPath(null)).toBe('/');
  });
});

describe('auth and comment schemas', () => {
  it('validates sign-up payload without phone or sms fields', () => {
    const valid = signUpSchema.safeParse({
      displayName: 'Alex Mercer',
      email: 'alex@example.com',
      password: 'password123',
    });
    expect(valid.success).toBe(true);

    const shortPw = signUpSchema.safeParse({
      displayName: 'Alex',
      email: 'alex@example.com',
      password: 'short',
    });
    expect(shortPw.success).toBe(false);
  });

  it('enforces comment length 1..1000', () => {
    expect(commentSchema.safeParse({ body: '   ' }).success).toBe(false);
    expect(commentSchema.safeParse({ body: 'Great video!' }).success).toBe(true);
    expect(commentSchema.safeParse({ body: 'a'.repeat(1001) }).success).toBe(false);
  });

  it('validates video metadata', () => {
    expect(
      videoMetadataSchema.safeParse({
        title: 'Build log #1',
        description: 'Details',
        category: 'Coding',
      }).success,
    ).toBe(true);

    expect(
      videoMetadataSchema.safeParse({
        title: 'Build log #1',
        description: '',
        category: 'InvalidCategory',
      }).success,
    ).toBe(false);
  });
});

describe('file validators', () => {
  it('validates video type and 50 MB size limit', () => {
    expect(validateVideoFile({ name: 'clip.mp4', type: 'video/mp4', size: 1024 }).valid).toBe(true);
    expect(validateVideoFile({ name: 'clip.txt', type: 'text/plain', size: 1024 }).valid).toBe(
      false,
    );
    expect(
      validateVideoFile({ name: 'huge.mp4', type: 'video/mp4', size: MAX_VIDEO_SIZE_BYTES + 1 })
        .valid,
    ).toBe(false);
  });

  it('validates thumbnail and avatar image types and limits', () => {
    expect(validateThumbnailFile({ name: 'thumb.webp', type: 'image/webp', size: 5000 }).valid).toBe(
      true,
    );
    expect(
      validateThumbnailFile({
        name: 'thumb.png',
        type: 'image/png',
        size: MAX_THUMBNAIL_SIZE_BYTES + 1,
      }).valid,
    ).toBe(false);

    expect(validateAvatarFile({ name: 'pfp.jpg', type: 'image/jpeg', size: 2048 }).valid).toBe(true);
    expect(
      validateAvatarFile({ name: 'pfp.png', type: 'image/png', size: MAX_AVATAR_SIZE_BYTES + 1 })
        .valid,
    ).toBe(false);
  });

  it('sanitizes filenames safely', () => {
    expect(sanitizeFilename('My Cool Video (Final)!.mp4')).toBe('my-cool-video-final-.mp4');
    expect(sanitizeFilename('   ')).toBe('file');
  });
});
