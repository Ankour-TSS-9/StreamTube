import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MessageSquare, Trash2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useAddComment, useComments, useDeleteComment } from '../../hooks/useComments';
import { formatRelativeTime } from '../../lib/format';
import { commentSchema } from '../../lib/validators';
import { Avatar } from '../ui/Avatar';
import { ErrorState } from '../ui/ErrorState';
import { Skeleton } from '../ui/Skeleton';

interface CommentSectionProps {
  videoId: string;
  isSample?: boolean;
}

export function CommentSection({ videoId, isSample = false }: CommentSectionProps) {
  const { user, profile } = useAuth();
  const location = useLocation();

  const commentsQuery = useComments(videoId);
  const addComment = useAddComment(videoId);
  const deleteComment = useDeleteComment(videoId);

  const [body, setBody] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const pages = commentsQuery.data?.pages ?? [];
  const totalCount = pages[0]?.totalCount ?? 0;
  const allComments = pages.flatMap((page) => page.comments);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (addComment.isPending) return;

    setValidationError(null);
    const parsed = commentSchema.safeParse({ body });
    if (!parsed.success) {
      setValidationError(parsed.error.flatten().fieldErrors.body?.[0] ?? 'Invalid comment.');
      return;
    }

    try {
      await addComment.mutateAsync(parsed.data.body);
      setBody('');
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Unable to post comment.');
    }
  };

  const authRedirect = `/auth?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`;

  return (
    <section aria-labelledby="comments-heading" className="flex flex-col gap-5 pt-2">
      <h2 id="comments-heading" className="type-section-heading text-text">
        {totalCount} {totalCount === 1 ? 'Comment' : 'Comments'}
      </h2>

      {isSample ? (
        <div className="rounded-panel border border-border bg-surface px-4 py-3 text-sm text-text-muted">
          Comments are unavailable on sample preview videos. Upload a real video to test comments.
        </div>
      ) : user ? (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2.5">
          <div className="flex items-start gap-3">
            <Avatar
              name={profile?.display_name ?? user.email ?? 'You'}
              src={profile?.avatar_url}
              size="md"
              className="mt-0.5"
            />
            <div className="flex flex-1 flex-col gap-2">
              <label htmlFor="comment-input" className="sr-only">
                Add a comment
              </label>
              <textarea
                id="comment-input"
                rows={2}
                maxLength={1000}
                value={body}
                onChange={(e) => {
                  setBody(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="Add a comment..."
                aria-invalid={Boolean(validationError)}
                aria-describedby={validationError ? 'comment-error' : undefined}
                className="type-body-sm w-full resize-y rounded-control border border-border bg-surface-2 px-3.5 py-2.5 text-text placeholder:text-text-muted focus:border-text-muted focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="type-meta">{body.length} / 1000</span>
                <button
                  type="submit"
                  disabled={addComment.isPending || body.trim().length === 0}
                  className="type-button rounded-pill bg-accent px-4 py-1.5 text-sm text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {addComment.isPending ? 'Posting...' : 'Post'}
                </button>
              </div>
              {validationError && (
                <p id="comment-error" role="alert" className="text-xs text-accent">
                  {validationError}
                </p>
              )}
            </div>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border bg-surface px-4 py-3">
          <p className="type-body-sm text-text-muted">Sign in to post a comment.</p>
          <Link
            to={authRedirect}
            className="type-button rounded-pill bg-text px-4 py-1.5 text-sm text-on-light transition-opacity hover:opacity-90"
          >
            Sign in
          </Link>
        </div>
      )}

      {commentsQuery.isLoading ? (
        <div className="space-y-4" aria-label="Loading comments">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="flex gap-3">
              <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-36" />
                <Skeleton className="h-4 w-5/6" />
              </div>
            </div>
          ))}
        </div>
      ) : commentsQuery.isError ? (
        <ErrorState
          title="Unable to load comments"
          message={
            commentsQuery.error instanceof Error
              ? commentsQuery.error.message
              : 'Please try again.'
          }
          onRetry={() => void commentsQuery.refetch()}
        />
      ) : allComments.length === 0 && !isSample ? (
        <div className="flex items-center gap-3 rounded-panel border border-border bg-surface px-4 py-6 text-text-muted">
          <MessageSquare className="h-5 w-5 shrink-0" aria-hidden="true" />
          <p className="type-body-sm">No comments yet. Start the conversation.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-5">
          {allComments.map((comment) => {
            const authorName = comment.profiles?.display_name ?? 'StreamTube User';
            const isOwner = Boolean(user && user.id === comment.user_id);
            const isOptimistic = comment.id.startsWith('optimistic-');

            return (
              <li key={comment.id} className="flex items-start gap-3">
                <Link to={`/channel/${comment.user_id}`} className="shrink-0">
                  <Avatar name={authorName} src={comment.profiles?.avatar_url} size="md" />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <Link
                      to={`/channel/${comment.user_id}`}
                      className="text-sm font-semibold text-text hover:underline"
                    >
                      {authorName}
                    </Link>
                    <span className="type-meta">{formatRelativeTime(comment.created_at)}</span>
                  </div>
                  <p className="type-body-sm mt-1 whitespace-pre-wrap break-words text-text/95">
                    {comment.body}
                  </p>
                </div>
                {isOwner && !isOptimistic && (
                  <button
                    type="button"
                    aria-label="Delete comment"
                    disabled={deleteComment.isPending}
                    onClick={() => deleteComment.mutate(comment.id)}
                    className="rounded-control p-1.5 text-text-muted transition-colors hover:bg-surface-2 hover:text-text disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {commentsQuery.hasNextPage && (
        <div>
          <button
            type="button"
            disabled={commentsQuery.isFetchingNextPage}
            onClick={() => void commentsQuery.fetchNextPage()}
            className="type-button rounded-pill border border-border bg-surface-2 px-4 py-2 text-sm text-text hover:border-text-muted disabled:opacity-50"
          >
            {commentsQuery.isFetchingNextPage ? 'Loading...' : 'Show more'}
          </button>
        </div>
      )}
    </section>
  );
}
