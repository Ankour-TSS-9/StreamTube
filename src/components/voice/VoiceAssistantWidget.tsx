import { useEffect, useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import {
  ELEVENLABS_AGENT_ID,
  VOICE_DISMISS_KEY,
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

  const handleDismiss = () => {
    persistVoiceDismissedFlag();
    setDismissed(true);
  };

  const handleRestore = () => {
    try {
      window.localStorage.removeItem(VOICE_DISMISS_KEY);
    } catch {
      // ignore storage restrictions
    }
    setDismissed(false);
  };

  // Dismissing shrinks the assistant to a small launcher instead of removing it for good.
  if (dismissed) {
    return (
      <button
        type="button"
        onClick={handleRestore}
        aria-label="Show voice assistant"
        title="Show assistant"
        className="fixed bottom-[72px] right-4 z-30 inline-flex h-12 w-12 items-center justify-center rounded-full border border-border bg-surface text-text shadow-lg transition-colors hover:border-text-muted md:bottom-6 md:right-6"
      >
        <MessageCircle className="h-5 w-5" aria-hidden="true" />
      </button>
    );
  }

  if (!ready) {
    return null;
  }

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
