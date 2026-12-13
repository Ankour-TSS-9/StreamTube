import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  ELEVENLABS_AGENT_ID,
  ensureElevenLabsScript,
  persistVoiceDismissedFlag,
  readVoiceDismissedFlag,
} from '../../lib/voiceWidget';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      'elevenlabs-convai': React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement> & { 'agent-id': string; dismissible?: string },
        HTMLElement
      >;
    }
  }
}

export function VoiceAssistantWidget() {
  const [dismissed, setDismissed] = useState<boolean>(() => readVoiceDismissedFlag());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (dismissed) return;

    let cancelled = false;
    let timeoutId: number | undefined;

    const loadAfterPaint = () => {
      if (cancelled) return;
      ensureElevenLabsScript();
      setReady(true);
    };

    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      const rafId = window.requestAnimationFrame(() => {
        timeoutId = window.setTimeout(loadAfterPaint, 0);
      });
      return () => {
        cancelled = true;
        window.cancelAnimationFrame(rafId);
        if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      };
    }

    timeoutId = window.setTimeout(loadAfterPaint, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [dismissed]);

  if (dismissed || !ready) {
    return null;
  }

  const handleDismiss = () => {
    persistVoiceDismissedFlag();
    setDismissed(true);
  };

  return (
    <aside
      aria-label="StreamTube Assistant"
      className="fixed bottom-[72px] right-4 z-30 flex flex-col items-end gap-1.5 md:bottom-6 md:right-6"
    >
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss voice assistant"
        title="Dismiss assistant"
        className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border bg-surface/95 text-text-muted transition-colors hover:border-text-muted hover:text-text"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <elevenlabs-convai agent-id={ELEVENLABS_AGENT_ID} dismissible="true" />
    </aside>
  );
}
