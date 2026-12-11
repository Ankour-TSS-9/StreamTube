import { AlertCircle, RotateCcw } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-panel border border-border bg-surface px-6 py-12 text-center"
    >
      <AlertCircle className="mb-3 h-8 w-8 text-accent" aria-hidden="true" />
      <h2 className="type-section-heading text-text">{title}</h2>
      <p className="type-body-sm mt-2 max-w-md text-text-muted">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="type-button mt-5 inline-flex items-center gap-2 rounded-control border border-border bg-surface-2 px-4 py-2 text-text transition-colors hover:border-text-muted"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Try again
        </button>
      )}
    </div>
  );
}
