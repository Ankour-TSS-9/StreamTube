import { Link } from 'react-router-dom';
import { Film } from 'lucide-react';
import { usePageMeta } from '../hooks/usePageMeta';

export default function NotFound() {
  usePageMeta({ title: 'Page not found' });
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-panel border border-border bg-surface text-text-muted">
        <Film className="h-6 w-6" aria-hidden="true" />
      </div>
      <p className="type-meta uppercase tracking-widest text-accent">404</p>
      <h1 className="type-page-title mt-1 text-text">Page not found</h1>
      <p className="type-body-sm mt-2 max-w-md text-text-muted">
        The video or page you requested does not exist or may have been moved.
      </p>
      <Link
        to="/"
        className="type-button mt-6 inline-flex items-center rounded-pill bg-accent px-5 py-2.5 text-on-accent transition-opacity hover:opacity-90"
      >
        Back to Home
      </Link>
    </div>
  );
}
