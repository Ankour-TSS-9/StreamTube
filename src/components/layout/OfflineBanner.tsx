import { AlertTriangle, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { supabaseConfigError } from '../../lib/supabase';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline && !supabaseConfigError) {
    return null;
  }

  return (
    <div className="border-b border-border bg-surface px-4 py-2.5 md:px-12">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-1.5 text-xs sm:flex-row sm:items-center sm:justify-between">
        {!isOnline && (
          <div role="status" className="flex items-center gap-2 text-text">
            <WifiOff className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <span>You appear to be offline. Some content may be unavailable until you reconnect.</span>
          </div>
        )}
        {supabaseConfigError && (
          <div role="status" className="flex items-center gap-2 text-text-muted">
            <AlertTriangle className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <span>{supabaseConfigError}</span>
          </div>
        )}
      </div>
    </div>
  );
}
