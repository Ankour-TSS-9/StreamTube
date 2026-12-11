import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-panel border border-border bg-surface px-6 py-14 text-center">
      {icon && <div className="mb-4 text-text-muted">{icon}</div>}
      <h2 className="type-section-heading text-text">{title}</h2>
      <p className="type-body-sm mt-2 max-w-md text-text-muted">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
