export const ELEVENLABS_AGENT_ID = 'agent_3501m99tjxfwedasevpsh2s522gq';
export const ELEVENLABS_SCRIPT_SRC = 'https://unpkg.com/@elevenlabs/convai-widget-embed';
export const VOICE_DISMISS_KEY = 'streamtube_voice_assistant_dismissed';

export function readVoiceDismissedFlag(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(VOICE_DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

export function persistVoiceDismissedFlag(): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(VOICE_DISMISS_KEY, '1');
    }
  } catch {
    // ignore storage restrictions
  }
}

export function ensureElevenLabsScript(): void {
  if (typeof document === 'undefined') return;
  const existing = document.querySelector(`script[src="${ELEVENLABS_SCRIPT_SRC}"]`);
  if (existing) return;

  const script = document.createElement('script');
  script.src = ELEVENLABS_SCRIPT_SRC;
  script.async = true;
  script.type = 'text/javascript';
  document.body.appendChild(script);
}
