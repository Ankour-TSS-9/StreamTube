import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import Auth from '../pages/Auth';
import AuthReset from '../pages/AuthReset';
import { ProtectedRoute } from '../components/layout/ProtectedRoute';
import { logActivity } from '../lib/activity';
import type { AuthContextValue } from '../hooks/useAuth';

const mockUseAuth = vi.fn<() => AuthContextValue>();

vi.mock('../hooks/useAuth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../hooks/useAuth')>();
  return {
    ...actual,
    useAuth: () => mockUseAuth(),
  };
});

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="location-display">{`${location.pathname}${location.search}`}</div>;
}

function makeAuthMock(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    session: null,
    user: null,
    profile: null,
    loading: false,
    isConfigured: true,
    isPasswordRecovery: false,
    signIn: vi.fn().mockResolvedValue(undefined),
    signUp: vi.fn().mockResolvedValue({ requiresEmailConfirmation: false, session: null }),
    signOut: vi.fn().mockResolvedValue(undefined),
    requestPasswordReset: vi.fn().mockResolvedValue(undefined),
    updatePassword: vi.fn().mockResolvedValue(undefined),
    refreshProfile: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('Auth page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates sign-in fields and surfaces auth errors', async () => {
    const user = userEvent.setup();
    const signInMock = vi.fn().mockRejectedValue(new Error('Invalid login credentials'));
    mockUseAuth.mockReturnValue(makeAuthMock({ signIn: signInMock }));

    render(
      <MemoryRouter initialEntries={['/auth']}>
        <Routes>
          <Route path="/auth" element={<Auth />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText('Password is required.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Email'), 'alex@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrongpass');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid login credentials');
  });

  it('renders sign-up without phone or SMS fields and handles email confirmation flow', async () => {
    const user = userEvent.setup();
    const signUpMock = vi
      .fn()
      .mockResolvedValue({ requiresEmailConfirmation: true, session: null });
    mockUseAuth.mockReturnValue(makeAuthMock({ signUp: signUpMock }));

    render(
      <MemoryRouter initialEntries={['/auth']}>
        <Routes>
          <Route path="/auth" element={<Auth />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('tab', { name: 'Sign up' }));

    expect(screen.queryByLabelText(/phone/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/sms/i)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('Display name'), 'Alex');
    await user.type(screen.getByLabelText('Email'), 'alex@example.com');
    await user.type(screen.getByLabelText('Password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByText('Password must be at least 8 characters.')).toBeInTheDocument();
    expect(signUpMock).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Password'));
    await user.type(screen.getByLabelText('Password'), 'strongpass123');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Check your email')).toBeInTheDocument();
    expect(screen.getByText('alex@example.com')).toBeInTheDocument();
  });

  it('prevents open redirects and redirects to safe single-slash path after sign-in', async () => {
    const user = userEvent.setup();
    const signInMock = vi.fn().mockResolvedValue(undefined);
    mockUseAuth.mockReturnValue(makeAuthMock({ signIn: signInMock }));

    render(
      <MemoryRouter initialEntries={['/auth?redirect=//evil.example.com']}>
        <Routes>
          <Route path="/auth" element={<Auth />} />
          <Route path="/" element={<LocationDisplay />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText('Email'), 'alex@example.com');
    await user.type(screen.getByLabelText('Password'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(screen.getByTestId('location-display')).toHaveTextContent('/');
    });
  });

  it('supports forgot password flow', async () => {
    const user = userEvent.setup();
    const requestPasswordReset = vi.fn().mockResolvedValue(undefined);
    mockUseAuth.mockReturnValue(makeAuthMock({ requestPasswordReset }));

    render(
      <MemoryRouter initialEntries={['/auth']}>
        <Routes>
          <Route path="/auth" element={<Auth />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Forgot password?' }));
    await user.type(screen.getByLabelText('Email'), 'alex@example.com');
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));

    expect(await screen.findByText('Reset link sent')).toBeInTheDocument();
    expect(requestPasswordReset).toHaveBeenCalledWith('alex@example.com');
  });
});

describe('AuthReset page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows unavailable message when no recovery session exists', () => {
    mockUseAuth.mockReturnValue(makeAuthMock());

    render(
      <MemoryRouter initialEntries={['/auth/reset']}>
        <Routes>
          <Route path="/auth/reset" element={<AuthReset />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Reset link unavailable')).toBeInTheDocument();
  });

  it('validates matching passwords and updates password on active recovery session', async () => {
    const user = userEvent.setup();
    const updatePassword = vi.fn().mockResolvedValue(undefined);
    mockUseAuth.mockReturnValue(
      makeAuthMock({
        isPasswordRecovery: true,
        updatePassword,
      }),
    );

    render(
      <MemoryRouter initialEntries={['/auth/reset']}>
        <Routes>
          <Route path="/auth/reset" element={<AuthReset />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText('New password'), 'newpassword123');
    await user.type(screen.getByLabelText('Confirm new password'), 'different123');
    await user.click(screen.getByRole('button', { name: 'Update password' }));

    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument();
    expect(updatePassword).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Confirm new password'));
    await user.type(screen.getByLabelText('Confirm new password'), 'newpassword123');
    await user.click(screen.getByRole('button', { name: 'Update password' }));

    expect(await screen.findByText('Password updated')).toBeInTheDocument();
    expect(updatePassword).toHaveBeenCalledWith('newpassword123');
  });
});

describe('ProtectedRoute', () => {
  it('redirects unauthenticated users to /auth with safe redirect query', () => {
    mockUseAuth.mockReturnValue(makeAuthMock());

    render(
      <MemoryRouter initialEntries={['/upload?draft=1']}>
        <Routes>
          <Route
            path="/upload"
            element={
              <ProtectedRoute>
                <div>Secret upload</div>
              </ProtectedRoute>
            }
          />
          <Route path="/auth" element={<LocationDisplay />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByTestId('location-display')).toHaveTextContent(
      '/auth?redirect=%2Fupload%3Fdraft%3D1',
    );
  });
});

describe('logActivity', () => {
  it('does not throw when called without blocking', () => {
    expect(() => logActivity('user-1', 'login', { method: 'password' })).not.toThrow();
  });
});
