import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Film, ImagePlus, UploadCloud, X } from 'lucide-react';
import { useUploadVideo } from '../hooks/useUpload';
import { usePageMeta } from '../hooks/usePageMeta';
import { formatDuration } from '../lib/format';
import { formatFileSize, probeVideoFile } from '../lib/media';
import {
  validateThumbnailFile,
  validateVideoFile,
  videoMetadataSchema,
} from '../lib/validators';
import { VIDEO_CATEGORIES, type VideoCategory } from '../types/database';

interface UploadFieldErrors {
  video?: string;
  thumbnail?: string;
  title?: string;
  description?: string;
  category?: string;
}

export default function Upload() {
  const navigate = useNavigate();
  const { isUploading, progress, statusText, error: uploadError, upload, cancelUpload, resetError } =
    useUploadVideo();

  usePageMeta({
    title: 'Upload video',
    description: 'Share your video with the StreamTube community.',
  });

  const videoInputRef = useRef<HTMLInputElement>(null);
  const thumbInputRef = useRef<HTMLInputElement>(null);

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [detectedDuration, setDetectedDuration] = useState<number | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<VideoCategory | ''>('');

  const [videoDragOver, setVideoDragOver] = useState(false);
  const [thumbDragOver, setThumbDragOver] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<UploadFieldErrors>({});

  useEffect(() => {
    if (!thumbnailFile || typeof URL.createObjectURL !== 'function') {
      setThumbnailPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(thumbnailFile);
    setThumbnailPreviewUrl(url);
    return () => {
      if (typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(url);
      }
    };
  }, [thumbnailFile]);

  const selectVideoFile = (file: File | undefined | null) => {
    if (!file) return;
    resetError();

    const check = validateVideoFile(file);
    if (!check.valid) {
      setFieldErrors((prev) => ({ ...prev, video: check.error }));
      return;
    }

    setFieldErrors((prev) => ({ ...prev, video: undefined }));
    setVideoFile(file);
    setDetectedDuration(null);

    if (!title.trim()) {
      const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      if (baseName) {
        setTitle(baseName.slice(0, 150));
      }
    }

    void probeVideoFile(file, false).then((probe) => {
      setDetectedDuration(probe.durationSeconds);
    });
  };

  const selectThumbnailFile = (file: File | undefined | null) => {
    if (!file) return;
    resetError();

    const check = validateThumbnailFile(file);
    if (!check.valid) {
      setFieldErrors((prev) => ({ ...prev, thumbnail: check.error }));
      return;
    }

    setFieldErrors((prev) => ({ ...prev, thumbnail: undefined }));
    setThumbnailFile(file);
  };

  const handleVideoDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setVideoDragOver(false);
    if (isUploading) return;
    selectVideoFile(event.dataTransfer.files[0]);
  };

  const handleThumbDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setThumbDragOver(false);
    if (isUploading) return;
    selectThumbnailFile(event.dataTransfer.files[0]);
  };

  const isFormReady =
    Boolean(videoFile) &&
    title.trim().length > 0 &&
    title.trim().length <= 150 &&
    Boolean(category);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isUploading) return;

    resetError();
    const nextErrors: UploadFieldErrors = {};

    if (!videoFile) {
      nextErrors.video = 'Please choose a video file to upload.';
    } else {
      const videoCheck = validateVideoFile(videoFile);
      if (!videoCheck.valid) nextErrors.video = videoCheck.error;
    }

    if (thumbnailFile) {
      const thumbCheck = validateThumbnailFile(thumbnailFile);
      if (!thumbCheck.valid) nextErrors.thumbnail = thumbCheck.error;
    }

    const metaCheck = videoMetadataSchema.safeParse({
      title,
      description,
      category,
    });
    if (!metaCheck.success) {
      const flat = metaCheck.error.flatten().fieldErrors;
      nextErrors.title = flat.title?.[0];
      nextErrors.description = flat.description?.[0];
      nextErrors.category = flat.category?.[0];
    }

    if (
      nextErrors.video ||
      nextErrors.thumbnail ||
      nextErrors.title ||
      nextErrors.description ||
      nextErrors.category ||
      !videoFile ||
      !metaCheck.success
    ) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    try {
      const createdId = await upload({
        videoFile,
        thumbnailFile,
        title: metaCheck.data.title,
        description: metaCheck.data.description,
        category: metaCheck.data.category,
        durationSeconds: detectedDuration,
      });
      navigate(`/watch/${createdId}`, { replace: true });
    } catch {
      // Error state is handled and displayed via useUploadVideo
    }
  };

  return (
    <div className="mx-auto w-full max-w-[720px]">
      <div className="mb-6">
        <h1 className="type-page-title text-text">Upload video</h1>
        <p className="type-body-sm mt-1 text-text-muted">MP4, WebM or MOV up to 50 MB</p>
      </div>

      {uploadError && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-2.5 rounded-control border border-accent/60 bg-accent/10 px-4 py-3 text-sm text-text"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <span>{uploadError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
        {/* Video drop zone */}
        <div className="flex flex-col gap-2">
          <span className="type-body-sm font-medium text-text">Video file</span>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!isUploading) setVideoDragOver(true);
            }}
            onDragLeave={() => setVideoDragOver(false)}
            onDrop={handleVideoDrop}
            className={`flex flex-col items-center justify-center rounded-panel border border-dashed px-6 py-10 text-center transition-colors ${
              videoDragOver
                ? 'border-accent bg-surface-2'
                : 'border-border bg-surface hover:border-text-muted'
            }`}
          >
            <input
              ref={videoInputRef}
              id="upload-video-file"
              type="file"
              accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
              disabled={isUploading}
              onChange={(e) => selectVideoFile(e.target.files?.[0])}
              className="sr-only"
            />

            {videoFile ? (
              <div className="flex flex-col items-center gap-2">
                <Film className="h-8 w-8 text-accent" aria-hidden="true" />
                <p className="type-card-title text-text">{videoFile.name}</p>
                <p className="type-meta">
                  {formatFileSize(videoFile.size)}
                  {detectedDuration !== null ? ` · ${formatDuration(detectedDuration)}` : ''}
                </p>
                {!isUploading && (
                  <button
                    type="button"
                    onClick={() => videoInputRef.current?.click()}
                    className="type-body-sm mt-2 rounded-pill border border-border bg-surface-2 px-4 py-1.5 text-text hover:border-text-muted"
                  >
                    Change file
                  </button>
                )}
              </div>
            ) : (
              <>
                <UploadCloud className="mb-3 h-9 w-9 text-text-muted" aria-hidden="true" />
                <p className="type-body-sm text-text">Drag and drop your video here</p>
                <p className="type-meta mt-1">MP4, WebM, or QuickTime (max 50 MB)</p>
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="type-button mt-4 rounded-pill border border-border bg-surface-2 px-5 py-2 text-sm text-text hover:border-text-muted"
                >
                  Choose file
                </button>
              </>
            )}
          </div>
          {fieldErrors.video && (
            <p className="text-xs text-accent" role="alert">
              {fieldErrors.video}
            </p>
          )}
        </div>

        {/* Thumbnail drop zone */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="type-body-sm font-medium text-text">
              Thumbnail <span className="font-normal text-text-muted">(optional)</span>
            </span>
            {thumbnailFile && !isUploading && (
              <button
                type="button"
                onClick={() => setThumbnailFile(null)}
                className="inline-flex items-center gap-1 text-xs text-text-muted hover:text-text"
              >
                <X className="h-3.5 w-3.5" />
                Remove
              </button>
            )}
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!isUploading) setThumbDragOver(true);
            }}
            onDragLeave={() => setThumbDragOver(false)}
            onDrop={handleThumbDrop}
            className={`flex flex-col items-center justify-center rounded-panel border border-dashed p-5 text-center transition-colors ${
              thumbDragOver
                ? 'border-accent bg-surface-2'
                : 'border-border bg-surface hover:border-text-muted'
            }`}
          >
            <input
              ref={thumbInputRef}
              id="upload-thumbnail-file"
              type="file"
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              disabled={isUploading}
              onChange={(e) => selectThumbnailFile(e.target.files?.[0])}
              className="sr-only"
            />

            {thumbnailPreviewUrl ? (
              <div className="flex w-full flex-col items-center gap-3 sm:flex-row sm:text-left">
                <img
                  src={thumbnailPreviewUrl}
                  alt="Selected thumbnail preview"
                  className="aspect-video w-48 shrink-0 rounded-control border border-border object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-text">{thumbnailFile?.name}</p>
                  <p className="type-meta mt-0.5">
                    {thumbnailFile ? formatFileSize(thumbnailFile.size) : ''}
                  </p>
                  {!isUploading && (
                    <button
                      type="button"
                      onClick={() => thumbInputRef.current?.click()}
                      className="type-body-sm mt-2 rounded-pill border border-border bg-surface-2 px-4 py-1.5 text-text hover:border-text-muted"
                    >
                      Replace thumbnail
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 py-2">
                <ImagePlus className="h-6 w-6 text-text-muted" aria-hidden="true" />
                <p className="type-meta">
                  JPG, PNG or WebP up to 5 MB. If omitted, we capture a frame from your video.
                </p>
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => thumbInputRef.current?.click()}
                  className="type-body-sm mt-1 rounded-pill border border-border bg-surface-2 px-4 py-1.5 text-text hover:border-text-muted disabled:opacity-50"
                >
                  Choose thumbnail
                </button>
              </div>
            )}
          </div>
          {fieldErrors.thumbnail && (
            <p className="text-xs text-accent" role="alert">
              {fieldErrors.thumbnail}
            </p>
          )}
        </div>

        {/* Title */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="upload-title" className="type-body-sm font-medium text-text">
              Title
            </label>
            <span className="type-meta">{title.length} / 150</span>
          </div>
          <input
            id="upload-title"
            type="text"
            maxLength={150}
            required
            disabled={isUploading}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Give your video a concise title"
            aria-invalid={Boolean(fieldErrors.title)}
            className="type-body-sm h-11 rounded-control border border-border bg-surface-2 px-3.5 text-text placeholder:text-text-muted focus:border-text-muted focus:outline-none disabled:opacity-60"
          />
          {fieldErrors.title && <p className="text-xs text-accent">{fieldErrors.title}</p>}
        </div>

        {/* Description */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="upload-description" className="type-body-sm font-medium text-text">
            Description
          </label>
          <textarea
            id="upload-description"
            rows={4}
            maxLength={5000}
            disabled={isUploading}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Tell viewers what your video is about"
            className="type-body-sm rounded-control border border-border bg-surface-2 px-3.5 py-2.5 text-text placeholder:text-text-muted focus:border-text-muted focus:outline-none disabled:opacity-60"
          />
          {fieldErrors.description && (
            <p className="text-xs text-accent">{fieldErrors.description}</p>
          )}
        </div>

        {/* Category chips (single select) */}
        <div className="flex flex-col gap-2">
          <span className="type-body-sm font-medium text-text">Category</span>
          <div role="radiogroup" aria-label="Video category" className="flex flex-wrap gap-2">
            {VIDEO_CATEGORIES.map((cat) => {
              const selected = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={isUploading}
                  onClick={() => {
                    setCategory(cat);
                    setFieldErrors((prev) => ({ ...prev, category: undefined }));
                  }}
                  className={`type-body-sm rounded-pill px-4 py-1.5 font-medium transition-colors disabled:opacity-60 ${
                    selected
                      ? 'bg-text text-on-light'
                      : 'border border-border bg-surface-2 text-text hover:border-text-muted'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
          {fieldErrors.category && <p className="text-xs text-accent">{fieldErrors.category}</p>}
        </div>

        {/* Progress Bar */}
        {isUploading && videoFile && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-panel border border-border bg-surface p-4"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-text">{videoFile.name}</p>
                <p className="type-meta">
                  {formatFileSize(videoFile.size)} · {statusText}
                </p>
              </div>
              <span className="text-sm font-semibold tabular-nums text-text">{progress}%</span>
            </div>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-pill bg-surface-2">
              <div
                className="h-full bg-accent transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={cancelUpload}
                className="type-body-sm rounded-pill border border-border bg-surface-2 px-4 py-1.5 text-text hover:border-text-muted"
              >
                Cancel upload
              </button>
            </div>
          </div>
        )}

        {/* Form Actions */}
        <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
          <Link
            to="/"
            className="type-button rounded-pill border border-border bg-surface-2 px-5 py-2.5 text-sm text-text hover:border-text-muted"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isUploading || !isFormReady}
            className="type-button rounded-pill bg-accent px-6 py-2.5 text-sm text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isUploading ? 'Publishing...' : 'Publish'}
          </button>
        </div>
      </form>
    </div>
  );
}
