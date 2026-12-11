import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Film, History, Pencil, Trash2, Upload } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { VideoCardSkeleton } from '../components/ui/Skeleton';
import { VideoGrid } from '../components/video/VideoGrid';
import { usePageMeta } from '../hooks/usePageMeta';
import {
  useClearWatchHistory,
  useDeleteVideo,
  useMyUploads,
  useMyWatchHistory,
  useUpdateVideo,
} from '../hooks/useAccount';
import { formatDuration, formatRelativeTime, formatViews } from '../lib/format';
import { videoMetadataSchema } from '../lib/validators';
import { VIDEO_CATEGORIES, type VideoCategory, type VideoWithChannel } from '../types/database';

export default function Library() {
  const historyQuery = useMyWatchHistory();
  const clearHistory = useClearWatchHistory();
  const uploadsQuery = useMyUploads();
  const updateVideo = useUpdateVideo();
  const deleteVideo = useDeleteVideo();

  usePageMeta({
    title: 'Library',
    description: 'Your watch history and uploaded videos on StreamTube.',
  });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategory, setEditCategory] = useState<VideoCategory>('Coding');
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const startEditing = (video: VideoWithChannel) => {
    setEditingId(video.id);
    setEditTitle(video.title);
    setEditDescription(video.description);
    setEditCategory(video.category);
    setEditError(null);
    setConfirmDeleteId(null);
  };

  const handleSaveEdit = async (event: FormEvent<HTMLFormElement>, videoId: string) => {
    event.preventDefault();
    if (updateVideo.isPending) return;

    const parsed = videoMetadataSchema.safeParse({
      title: editTitle,
      description: editDescription,
      category: editCategory,
    });

    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setEditError(
        flat.title?.[0] ?? flat.description?.[0] ?? flat.category?.[0] ?? 'Invalid video details.',
      );
      return;
    }

    setEditError(null);
    try {
      await updateVideo.mutateAsync({
        videoId,
        title: parsed.data.title,
        description: parsed.data.description,
        category: parsed.data.category,
      });
      setEditingId(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to update video.');
    }
  };

  const history = historyQuery.data ?? [];
  const uploads = uploadsQuery.data ?? [];

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="type-page-title text-text">Library</h1>
        <Link
          to="/upload"
          className="type-button inline-flex items-center gap-2 rounded-pill bg-accent px-5 py-2 text-sm text-on-accent transition-opacity hover:opacity-90"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          Upload video
        </Link>
      </div>

      {/* Watch history */}
      <section aria-labelledby="history-heading" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="history-heading" className="type-section-heading text-text">
            Watch history
          </h2>
          {history.length > 0 && (
            <button
              type="button"
              disabled={clearHistory.isPending}
              onClick={() => clearHistory.mutate()}
              className="type-body-sm rounded-pill border border-border bg-surface-2 px-4 py-1.5 text-text hover:border-text-muted disabled:opacity-60"
            >
              {clearHistory.isPending ? 'Clearing...' : 'Clear history'}
            </button>
          )}
        </div>

        {historyQuery.isError ? (
          <ErrorState
            title="Unable to load watch history"
            message={
              historyQuery.error instanceof Error
                ? historyQuery.error.message
                : 'Please try again.'
            }
            onRetry={() => void historyQuery.refetch()}
          />
        ) : !historyQuery.isLoading && history.length === 0 ? (
          <EmptyState
            icon={<History className="h-8 w-8" aria-hidden="true" />}
            title="No watch history yet"
            description="Videos you watch while signed in will appear here."
            action={
              <Link
                to="/"
                className="type-button rounded-pill border border-border bg-surface-2 px-5 py-2 text-sm text-text hover:border-text-muted"
              >
                Browse videos
              </Link>
            }
          />
        ) : (
          <VideoGrid videos={history} loading={historyQuery.isLoading} skeletonCount={4} />
        )}
      </section>

      {/* My uploads */}
      <section aria-labelledby="my-uploads-heading" className="flex flex-col gap-4">
        <h2 id="my-uploads-heading" className="type-section-heading text-text">
          My uploads
        </h2>

        {uploadsQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <VideoCardSkeleton key={index} />
            ))}
          </div>
        ) : uploadsQuery.isError ? (
          <ErrorState
            title="Unable to load your uploads"
            message={
              uploadsQuery.error instanceof Error
                ? uploadsQuery.error.message
                : 'Please try again.'
            }
            onRetry={() => void uploadsQuery.refetch()}
          />
        ) : uploads.length === 0 ? (
          <EmptyState
            icon={<Film className="h-8 w-8" aria-hidden="true" />}
            title="No uploads yet"
            description="Share your first video with StreamTube."
            action={
              <Link
                to="/upload"
                className="type-button rounded-pill bg-accent px-5 py-2 text-sm text-on-accent"
              >
                Upload video
              </Link>
            }
          />
        ) : (
          <div className="flex flex-col gap-4">
            {uploads.map((video) => {
              const isEditing = editingId === video.id;
              const isConfirmingDelete = confirmDeleteId === video.id;
              const duration = formatDuration(video.duration_seconds);

              return (
                <article
                  key={video.id}
                  className="rounded-panel border border-border bg-surface p-4"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
                      <Link
                        to={`/watch/${video.id}`}
                        className="relative aspect-video w-full shrink-0 overflow-hidden rounded-control border border-border bg-surface-2 sm:w-44"
                      >
                        {video.thumbnail_url && (
                          <img
                            src={video.thumbnail_url}
                            alt={video.title}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        )}
                        {duration && (
                          <span className="absolute bottom-1.5 right-1.5 rounded-control bg-bg/85 px-1.5 py-0.5 text-[11px] font-medium text-text">
                            {duration}
                          </span>
                        )}
                      </Link>

                      <div className="min-w-0">
                        <Link
                          to={`/watch/${video.id}`}
                          className="type-card-title line-clamp-2 text-text hover:underline"
                        >
                          {video.title}
                        </Link>
                        <p className="type-meta mt-1">
                          {video.category} · {formatViews(video.view_count)} ·{' '}
                          {formatRelativeTime(video.created_at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEditing(video)}
                        className="type-body-sm inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface-2 px-3.5 py-1.5 text-text hover:border-text-muted"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </button>

                      {isConfirmingDelete ? (
                        <>
                          <button
                            type="button"
                            disabled={deleteVideo.isPending}
                            onClick={() => {
                              deleteVideo.mutate(video, {
                                onSuccess: () => setConfirmDeleteId(null),
                              });
                            }}
                            className="type-body-sm rounded-pill bg-accent px-3.5 py-1.5 font-semibold text-on-accent disabled:opacity-60"
                          >
                            {deleteVideo.isPending ? 'Deleting...' : 'Confirm delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="type-body-sm rounded-pill border border-border bg-surface-2 px-3.5 py-1.5 text-text"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(video.id);
                            setEditingId(null);
                          }}
                          className="type-body-sm inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface-2 px-3.5 py-1.5 text-text hover:border-accent hover:text-accent"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditing && (
                    <form
                      onSubmit={(e) => void handleSaveEdit(e, video.id)}
                      className="mt-4 flex flex-col gap-3 border-t border-border pt-4"
                    >
                      {editError && (
                        <p role="alert" className="text-xs text-accent">
                          {editError}
                        </p>
                      )}

                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor={`edit-title-${video.id}`}
                          className="type-body-sm font-medium text-text"
                        >
                          Title
                        </label>
                        <input
                          id={`edit-title-${video.id}`}
                          type="text"
                          maxLength={150}
                          required
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="type-body-sm h-10 rounded-control border border-border bg-surface-2 px-3 text-text focus:border-text-muted focus:outline-none"
                        />
                      </div>

                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor={`edit-desc-${video.id}`}
                          className="type-body-sm font-medium text-text"
                        >
                          Description
                        </label>
                        <textarea
                          id={`edit-desc-${video.id}`}
                          rows={3}
                          maxLength={5000}
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          className="type-body-sm rounded-control border border-border bg-surface-2 px-3 py-2 text-text focus:border-text-muted focus:outline-none"
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {VIDEO_CATEGORIES.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setEditCategory(cat)}
                            className={`type-body-sm rounded-pill px-3.5 py-1 font-medium ${
                              editCategory === cat
                                ? 'bg-text text-on-light'
                                : 'border border-border bg-surface-2 text-text'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>

                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="type-body-sm rounded-pill border border-border bg-surface-2 px-4 py-1.5 text-text"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={updateVideo.isPending}
                          className="type-button rounded-pill bg-accent px-5 py-1.5 text-sm text-on-accent disabled:opacity-60"
                        >
                          {updateVideo.isPending ? 'Saving...' : 'Save changes'}
                        </button>
                      </div>
                    </form>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
