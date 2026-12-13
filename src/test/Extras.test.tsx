import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { VoiceAssistantWidget } from '../components/voice/VoiceAssistantWidget';
import {
  ELEVENLABS_AGENT_ID,
  ELEVENLABS_SCRIPT_SRC,
  VOICE_DISMISS_KEY,
  ensureElevenLabsScript,
} from '../lib/voiceWidget';
import { _resetInFlightForTests, triggerWelcomeEmail } from '../lib/welcomeEmail';

const mockInvoke = vi.fn();

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabaseConfigError: null,
  supabase: {
    functions: {
      invoke: (...args: unknown[]) => mockInvoke(...args),
    },
  },
}));

describe('VoiceAssistantWidget', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    document.querySelectorAll(`script[src="${ELEVENLABS_SCRIPT_SRC}"]`).forEach((el) => el.remove());
  });

  it('injects the ElevenLabs script once and renders the widget lazily after paint', async () => {
    const { container } = render(<VoiceAssistantWidget />);

    // Not rendered synchronously before paint callback
    expect(container.querySelector('elevenlabs-convai')).not.toBeInTheDocument();

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
    });

    const convai = container.querySelector('elevenlabs-convai');
    expect(convai).toBeInTheDocument();
    expect(convai).toHaveAttribute('agent-id', ELEVENLABS_AGENT_ID);

    // Script deduplication: calling again must not add a second tag
    ensureElevenLabsScript();
    expect(document.querySelectorAll(`script[src="${ELEVENLABS_SCRIPT_SRC}"]`)).toHaveLength(1);
  });

  it('persists dismissal when user hides the assistant', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<VoiceAssistantWidget />);

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
    });

    const dismissBtn = screen.getByRole('button', { name: 'Dismiss voice assistant' });
    await user.click(dismissBtn);

    expect(window.localStorage.getItem(VOICE_DISMISS_KEY)).toBe('1');
    expect(screen.queryByLabelText('StreamTube Assistant')).not.toBeInTheDocument();

    // Remains dismissed on new mount
    rerender(<VoiceAssistantWidget key="remount" />);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
    });
    expect(screen.queryByLabelText('StreamTube Assistant')).not.toBeInTheDocument();
  });

  it('shows a launcher after dismissal and restores the assistant when clicked', async () => {
    const user = userEvent.setup();
    const { container } = render(<VoiceAssistantWidget />);

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
    });

    await user.click(screen.getByRole('button', { name: 'Dismiss voice assistant' }));
    expect(container.querySelector('elevenlabs-convai')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Show voice assistant' }));
    expect(window.localStorage.getItem(VOICE_DISMISS_KEY)).toBeNull();

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
    });
    expect(container.querySelector('elevenlabs-convai')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show voice assistant' })).not.toBeInTheDocument();
  });
});

describe('triggerWelcomeEmail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    // Reset the module-level in-flight set so each test starts clean
    _resetInFlightForTests();
  });

  it('invokes send-welcome-email without client email and skips repeat calls once sent', async () => {
    mockInvoke.mockResolvedValue({ data: { sent: true }, error: null });

    triggerWelcomeEmail('user-123');
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(mockInvoke).toHaveBeenCalledTimes(1);
    expect(mockInvoke).toHaveBeenCalledWith('send-welcome-email', {
      body: { siteUrl: window.location.origin },
    });

    // Second call for same user: in-flight set + localStorage both block it
    triggerWelcomeEmail('user-123');
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(mockInvoke).toHaveBeenCalledTimes(1);
  });

  it('fails softly and does not mark sent when edge function errors', async () => {
    mockInvoke.mockRejectedValue(new Error('Network error'));

    expect(() => triggerWelcomeEmail('user-999')).not.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(window.localStorage.getItem('streamtube_welcome_sent_user-999')).toBeNull();
  });

  it('fires exactly one HTTP call when two invocations arrive simultaneously for the same user', async () => {
    // Simulate the real-world race: signUp() calls triggerWelcomeEmail, then
    // onAuthStateChange fires SIGNED_IN 60 ms later and calls it again.
    // Both arrive before the Promise from the first call has resolved.
    mockInvoke.mockResolvedValue({ data: { sent: true }, error: null });

    // Fire both calls synchronously — no await between them
    triggerWelcomeEmail('user-race');
    triggerWelcomeEmail('user-race');

    // Let both Promises settle
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(mockInvoke).toHaveBeenCalledTimes(1);
  });

  it('fires exactly one HTTP call when a delayed second invocation arrives 60 ms later', async () => {
    // The in-flight set must still be populated when the delayed call arrives,
    // even though the Promise may not have resolved yet.
    mockInvoke.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve({ data: { sent: true }, error: null }), 200)),
    );

    triggerWelcomeEmail('user-delayed');

    // 60 ms later — Promise is still pending
    await new Promise((resolve) => setTimeout(resolve, 60));
    triggerWelcomeEmail('user-delayed');

    // Let everything settle
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(mockInvoke).toHaveBeenCalledTimes(1);
  });
});
