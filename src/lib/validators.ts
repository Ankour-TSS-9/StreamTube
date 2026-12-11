import { z } from 'zod';
import { VIDEO_CATEGORIES } from '../types/database';

export const MAX_VIDEO_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_THUMBNAIL_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_AVATAR_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

export const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'] as const;
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const signInSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export const signUpSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Display name must be at least 2 characters.')
    .max(50, 'Display name must be 50 characters or less.'),
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
});

export const resetPasswordRequestSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
});

export const resetPasswordConfirmSchema = z
  .object({
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    confirmPassword: z.string().min(8, 'Confirm your new password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const commentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Comment cannot be empty.')
    .max(1000, 'Comment must be 1,000 characters or less.'),
});

export const videoMetadataSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Title is required.')
    .max(150, 'Title must be 150 characters or less.'),
  description: z.string().trim().max(5000, 'Description is too long.'),
  category: z.enum(VIDEO_CATEGORIES, {
    errorMap: () => ({ message: 'Please select a category.' }),
  }),
});

export const profileSettingsSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Display name must be at least 2 characters.')
    .max(50, 'Display name must be 50 characters or less.'),
});

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function validateVideoFile(file: Pick<File, 'type' | 'size' | 'name'>): FileValidationResult {
  const hasAllowedMime = (ALLOWED_VIDEO_TYPES as readonly string[]).includes(file.type);
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const hasAllowedExt = ['mp4', 'webm', 'mov'].includes(ext);

  if (!hasAllowedMime && !(file.type === '' && hasAllowedExt)) {
    return { valid: false, error: 'Unsupported video format. Choose an MP4, WebM, or MOV file.' };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'The selected video file is empty.' };
  }
  if (file.size > MAX_VIDEO_SIZE_BYTES) {
    return { valid: false, error: 'Video file exceeds the 50 MB limit.' };
  }
  return { valid: true };
}

export function validateThumbnailFile(
  file: Pick<File, 'type' | 'size' | 'name'>,
): FileValidationResult {
  return validateImageFile(file, MAX_THUMBNAIL_SIZE_BYTES, '5 MB', 'Thumbnail');
}

export function validateAvatarFile(file: Pick<File, 'type' | 'size' | 'name'>): FileValidationResult {
  return validateImageFile(file, MAX_AVATAR_SIZE_BYTES, '2 MB', 'Avatar');
}

function validateImageFile(
  file: Pick<File, 'type' | 'size' | 'name'>,
  maxBytes: number,
  maxLabel: string,
  label: string,
): FileValidationResult {
  const hasAllowedMime = (ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type);
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const hasAllowedExt = ['jpg', 'jpeg', 'png', 'webp'].includes(ext);

  if (!hasAllowedMime && !(file.type === '' && hasAllowedExt)) {
    return { valid: false, error: `${label} must be a JPG, PNG, or WebP image.` };
  }
  if (file.size <= 0) {
    return { valid: false, error: `The selected ${label.toLowerCase()} file is empty.` };
  }
  if (file.size > maxBytes) {
    return { valid: false, error: `${label} exceeds the ${maxLabel} limit.` };
  }
  return { valid: true };
}

/**
 * Accepts only same-origin paths starting with a single `/` to prevent open redirects.
 */
export function sanitizeRedirectPath(raw: string | null | undefined): string {
  if (!raw) return '/';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return '/';
  }
  try {
    const parsed = new URL(trimmed, 'https://streamtube.local');
    if (parsed.origin !== 'https://streamtube.local') return '/';
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return '/';
  }
}

export function sanitizeFilename(filename: string): string {
  const cleaned = filename
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'file';
}
