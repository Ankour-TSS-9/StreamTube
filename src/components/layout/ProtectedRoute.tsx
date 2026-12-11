import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { sanitizeRedirectPath } from '../../lib/validators';
import { Skeleton } from '../ui/Skeleton';

interface ProtectedRouteProps {
  children: ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 py-8" aria-label="Checking authentication">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full rounded-panel" />
      </div>
    );
  }

  if (!user) {
    const requestedPath = sanitizeRedirectPath(`${location.pathname}${location.search}`);
    const redirectParam = encodeURIComponent(requestedPath);
    return <Navigate to={`/auth?redirect=${redirectParam}`} replace />;
  }

  return <>{children}</>;
}
