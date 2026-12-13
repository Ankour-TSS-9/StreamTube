import { sanitizeFilename } from './validators';

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

const EXTENSION_CONTENT_TYPES: Record<string, string> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

/**
 * Content-Type to send with an upload. Browsers sometimes report an empty `file.type`
 * (the validators allow that when the extension is fine), so fall back to the extension.
 * Storage buckets restrict allowed MIME types, so "application/octet-stream" would be rejected.
 */
export function resolveContentType(file: Pick<File, 'type' | 'name'>): string {
  if (file.type) return file.type;
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return EXTENSION_CONTENT_TYPES[ext] ?? 'application/octet-stream';
}

export function buildStorageObjectPath(userId: string, filename: string): string {
  const randomPrefix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${userId}/${randomPrefix}-${sanitizeFilename(filename)}`;
}

/**
 * Extracts Supabase storage object path from a public URL for a given bucket.
 */
export function extractStoragePathFromPublicUrl(
  publicUrl: string | null | undefined,
  bucket: string,
): string | null {
  if (!publicUrl) return null;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  const rawPath = publicUrl.slice(idx + marker.length).split('?')[0] ?? '';
  return rawPath ? decodeURIComponent(rawPath) : null;
}

export interface VideoFileProbeResult {
  durationSeconds: number | null;
  generatedThumbnail: File | null;
}

/**
 * Reads video duration via hidden `<video>` loadedmetadata and optionally captures a frame
 * onto a `<canvas>` as a JPEG thumbnail when the user didn't choose one.
 */
export async function probeVideoFile(
  file: File,
  captureThumbnail: boolean,
): Promise<VideoFileProbeResult> {
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return { durationSeconds: null, generatedThumbnail: null };
  }

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.preload = 'metadata';
  video.muted = true;
  video.playsInline = true;
  video.src = objectUrl;

  try {
    const durationSeconds = await new Promise<number | null>((resolve) => {
      const timeout = window.setTimeout(() => resolve(null), 10_000);
      video.onloadedmetadata = () => {
        window.clearTimeout(timeout);
        const dur = Number.isFinite(video.duration) && video.duration > 0 ? Math.round(video.duration) : null;
        resolve(dur);
      };
      video.onerror = () => {
        window.clearTimeout(timeout);
        resolve(null);
      };
    });

    if (!captureThumbnail || video.videoWidth === 0 || video.videoHeight === 0) {
      return { durationSeconds, generatedThumbnail: null };
    }

    const seekTarget =
      durationSeconds && durationSeconds > 1 ? Math.min(2, Math.max(0.5, durationSeconds * 0.2)) : 0;

    if (seekTarget > 0) {
      await new Promise<void>((resolve) => {
        const timeout = window.setTimeout(resolve, 4_000);
        video.onseeked = () => {
          window.clearTimeout(timeout);
          resolve();
        };
        video.onerror = () => {
          window.clearTimeout(timeout);
          resolve();
        };
        video.currentTime = seekTarget;
      });
    }

    const canvas = document.createElement('canvas');
    const maxWidth = 1280;
    const scale = video.videoWidth > maxWidth ? maxWidth / video.videoWidth : 1;
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { durationSeconds, generatedThumbnail: null };
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) => {
      try {
        canvas.toBlob((result) => resolve(result), 'image/jpeg', 0.85);
      } catch {
        resolve(null);
      }
    });

    const generatedThumbnail = blob
      ? new File([blob], 'auto-thumbnail.jpg', { type: 'image/jpeg' })
      : null;

    return { durationSeconds, generatedThumbnail };
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}

export interface XhrUploadOptions {
  bucket: 'videos' | 'thumbnails' | 'avatars';
  objectPath: string;
  file: File;
  accessToken: string;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

export class UploadCancelledError extends Error {
  constructor() {
    super('Upload cancelled.');
    this.name = 'UploadCancelledError';
  }
}

/**
 * Uploads a file to Supabase Storage using XMLHttpRequest for real byte-level progress and cancellation.
 */
export async function uploadFileWithProgress({
  bucket,
  objectPath,
  file,
  accessToken,
  onProgress,
  signal,
}: XhrUploadOptions): Promise<void> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';

  if (!supabaseUrl || !publishableKey) {
    throw new Error('Supabase configuration is missing.');
  }

  const encodedPath = objectPath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const endpoint = `${supabaseUrl}/storage/v1/object/${bucket}/${encodedPath}`;

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    const handleAbortSignal = () => {
      xhr.abort();
    };

    if (signal) {
      if (signal.aborted) {
        reject(new UploadCancelledError());
        return;
      }
      signal.addEventListener('abort', handleAbortSignal, { once: true });
    }

    xhr.open('POST', endpoint, true);
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    xhr.setRequestHeader('apikey', publishableKey);
    xhr.setRequestHeader('Content-Type', resolveContentType(file));
    xhr.setRequestHeader('x-upsert', 'false');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
        onProgress?.(pct);
      }
    };

    xhr.onload = () => {
      signal?.removeEventListener('abort', handleAbortSignal);
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        let message = `Upload failed (${xhr.status})`;
        try {
          const body = JSON.parse(xhr.responseText) as { message?: string; error?: string };
          if (body.message || body.error) {
            message = body.message ?? body.error ?? message;
          }
        } catch {
          // ignore non-JSON error text
        }
        reject(new Error(message));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener('abort', handleAbortSignal);
      reject(new Error('Network error while uploading file.'));
    };

    xhr.onabort = () => {
      signal?.removeEventListener('abort', handleAbortSignal);
      reject(new UploadCancelledError());
    };

    xhr.send(file);
  });
}
