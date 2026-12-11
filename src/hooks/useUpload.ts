import { useCallback, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { logActivity } from '../lib/activity';
import {
  UploadCancelledError,
  buildStorageObjectPath,
  probeVideoFile,
  uploadFileWithProgress,
} from '../lib/media';
import { supabase } from '../lib/supabase';
import type { VideoCategory } from '../types/database';
import { useAuth } from './useAuth';
import { videoQueryKeys } from './useVideos';

export interface UploadVideoPayload {
  videoFile: File;
  thumbnailFile: File | null;
  title: string;
  description: string;
  category: VideoCategory;
  durationSeconds?: number | null;
}

export interface UploadState {
  isUploading: boolean;
  progress: number;
  statusText: string;
  error: string | null;
}

export function useUploadVideo() {
  const { user, session } = useAuth();
  const queryClient = useQueryClient();
  const abortControllerRef = useRef<AbortController | null>(null);

  const [state, setState] = useState<UploadState>({
    isUploading: false,
    progress: 0,
    statusText: '',
    error: null,
  });

  const cancelUpload = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const resetError = useCallback(() => {
    setState((prev) => ({ ...prev, error: null }));
  }, []);

  const upload = useCallback(
    async (payload: UploadVideoPayload): Promise<string> => {
      if (!supabase || !user || !session?.access_token) {
        throw new Error('You must be signed in to upload a video.');
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;

      setState({
        isUploading: true,
        progress: 0,
        statusText: 'Preparing media...',
        error: null,
      });

      const uploadedObjects: Array<{ bucket: 'videos' | 'thumbnails'; path: string }> = [];

      try {
        let resolvedDuration = payload.durationSeconds ?? null;
        let resolvedThumbnail = payload.thumbnailFile;

        if (resolvedDuration === null || !resolvedThumbnail) {
          const probe = await probeVideoFile(payload.videoFile, !resolvedThumbnail);
          if (resolvedDuration === null) {
            resolvedDuration = probe.durationSeconds;
          }
          if (!resolvedThumbnail && probe.generatedThumbnail) {
            resolvedThumbnail = probe.generatedThumbnail;
          }
        }

        if (controller.signal.aborted) {
          throw new UploadCancelledError();
        }

        const videoPath = buildStorageObjectPath(user.id, payload.videoFile.name);
        setState({
          isUploading: true,
          progress: 0,
          statusText: 'Uploading video...',
          error: null,
        });

        await uploadFileWithProgress({
          bucket: 'videos',
          objectPath: videoPath,
          file: payload.videoFile,
          accessToken: session.access_token,
          signal: controller.signal,
          onProgress: (pct) => {
            const weighted = resolvedThumbnail ? Math.round(pct * 0.85) : Math.round(pct * 0.95);
            setState((prev) => ({ ...prev, progress: weighted }));
          },
        });
        uploadedObjects.push({ bucket: 'videos', path: videoPath });

        let thumbnailPublicUrl: string | null = null;
        if (resolvedThumbnail) {
          if (controller.signal.aborted) {
            throw new UploadCancelledError();
          }
          const thumbPath = buildStorageObjectPath(user.id, resolvedThumbnail.name);
          setState((prev) => ({
            ...prev,
            progress: 86,
            statusText: 'Uploading thumbnail...',
          }));

          await uploadFileWithProgress({
            bucket: 'thumbnails',
            objectPath: thumbPath,
            file: resolvedThumbnail,
            accessToken: session.access_token,
            signal: controller.signal,
            onProgress: (pct) => {
              setState((prev) => ({ ...prev, progress: 85 + Math.round(pct * 0.1) }));
            },
          });
          uploadedObjects.push({ bucket: 'thumbnails', path: thumbPath });
          thumbnailPublicUrl = supabase.storage.from('thumbnails').getPublicUrl(thumbPath)
            .data.publicUrl;
        }

        const videoPublicUrl = supabase.storage.from('videos').getPublicUrl(videoPath)
          .data.publicUrl;

        setState((prev) => ({
          ...prev,
          progress: 96,
          statusText: 'Publishing video...',
        }));

        const { data: inserted, error: insertError } = await supabase
          .from('videos')
          .insert({
            owner_id: user.id,
            title: payload.title.trim(),
            description: payload.description.trim(),
            category: payload.category,
            video_url: videoPublicUrl,
            thumbnail_url: thumbnailPublicUrl,
            duration_seconds: resolvedDuration,
          })
          .select('id')
          .single();

        if (insertError || !inserted?.id) {
          throw new Error(insertError?.message || 'Unable to save video details.');
        }

        logActivity(user.id, 'upload', {
          video_id: inserted.id,
          size_bytes: payload.videoFile.size,
        });

        await queryClient.invalidateQueries({ queryKey: videoQueryKeys.all });
        await queryClient.invalidateQueries({ queryKey: ['library', user.id] });
        await queryClient.invalidateQueries({ queryKey: videoQueryKeys.channel(user.id) });

        setState({
          isUploading: false,
          progress: 100,
          statusText: 'Published',
          error: null,
        });

        return String(inserted.id);
      } catch (err) {
        // Clean up any uploaded storage files if DB insert failed or upload was cancelled
        for (const obj of uploadedObjects) {
          await supabase.storage
            .from(obj.bucket)
            .remove([obj.path])
            .catch(() => undefined);
        }

        const message =
          err instanceof UploadCancelledError
            ? 'Upload cancelled.'
            : err instanceof Error
              ? err.message
              : 'Upload failed. Please try again.';

        setState({
          isUploading: false,
          progress: 0,
          statusText: '',
          error: message,
        });
        throw err;
      } finally {
        abortControllerRef.current = null;
      }
    },
    [queryClient, session?.access_token, user],
  );

  return {
    ...state,
    upload,
    cancelUpload,
    resetError,
  };
}
