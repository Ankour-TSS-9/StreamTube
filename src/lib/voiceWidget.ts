export const ELEVENLABS_AGENT_ID = 'agent_3501m99tjxfwedasevpsh2s522gq';
// Pinned to an exact version (published 2026-11-26) with a Subresource Integrity hash, so a
// compromised or malicious new release can never run on our origin. To upgrade: pick a version
// that is at least two weeks old, re-hash dist/index.js (sha384, base64) and update both values.
export const ELEVENLABS_SCRIPT_SRC =
  'https://unpkg.com/@elevenlabs/convai-widget-embed@0.28.1/dist/index.js';
export const ELEVENLABS_SCRIPT_INTEGRITY =
  'sha384-DnflmLSC5VzWw39AsZf5/CcpZHvsN6RyfDY4fcnbNUcW+w/ry9QWJh+QeECFkrjj';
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
  script.integrity = ELEVENLABS_SCRIPT_INTEGRITY;
  script.crossOrigin = 'anonymous';
  script.async = true;
  script.type = 'text/javascript';
  document.body.appendChild(script);
}
