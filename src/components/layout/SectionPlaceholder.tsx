import { Link } from 'react-router-dom';

interface SectionPlaceholderProps {
  title: string;
  phaseLabel: string;
  description: string;
}

export function SectionPlaceholder({ title, phaseLabel, description }: SectionPlaceholderProps) {
  return (
    <div className="mx-auto max-w-2xl rounded-panel-lg border border-border bg-surface p-8">
      <p className="type-meta uppercase tracking-wider text-accent">{phaseLabel}</p>
      <h1 className="type-page-title mt-1 text-text">{title}</h1>
      <p className="type-body-sm mt-2 text-text-muted">{description}</p>
      <Link
        to="/"
        className="type-button mt-6 inline-flex items-center rounded-pill border border-border bg-surface-2 px-4 py-2 text-sm text-text hover:border-text-muted"
      >
        Back to Home
      </Link>
    </div>
  );
}
