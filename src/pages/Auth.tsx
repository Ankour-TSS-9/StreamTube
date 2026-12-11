import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Mail } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { usePageMeta } from '../hooks/usePageMeta';
import {
  resetPasswordRequestSchema,
  sanitizeRedirectPath,
  signInSchema,
  signUpSchema,
} from '../lib/validators';
import { Skeleton } from '../components/ui/Skeleton';

type AuthMode = 'signin' | 'signup' | 'forgot';

interface FieldErrors {
  displayName?: string;
  email?: string;
  password?: string;
}

export default function Auth() {
  const { user, loading, isConfigured, signIn, signUp, requestPasswordReset } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const redirectTarget = sanitizeRedirectPath(searchParams.get('redirect'));

  const [mode, setMode] = useState<AuthMode>('signin');

  usePageMeta({
    title: mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Reset password' : 'Sign in',
    description: 'Sign in or create a StreamTube account to upload, like, and comment.',
  });
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState<string | null>(null);
  const [resetSentEmail, setResetSentEmail] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="mx-auto my-8 w-full max-w-[440px]">
        <Skeleton className="h-[420px] w-full rounded-panel-lg" />
      </div>
    );
  }

  if (user) {
    return <Navigate to={redirectTarget} replace />;
  }

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setFieldErrors({});
    setFormError(null);
    setPendingConfirmationEmail(null);
    setResetSentEmail(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    setFieldErrors({});
    setFormError(null);

    if (!isConfigured) {
      setFormError(
        'Supabase environment variables are not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.',
      );
      return;
    }

    if (mode === 'signin') {
      const parsed = signInSchema.safeParse({ email, password });
      if (!parsed.success) {
        const flat = parsed.error.flatten().fieldErrors;
        setFieldErrors({
          email: flat.email?.[0],
          password: flat.password?.[0],
        });
        return;
      }

      setSubmitting(true);
      try {
        await signIn(parsed.data.email, parsed.data.password);
        navigate(redirectTarget, { replace: true });
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'signup') {
      const parsed = signUpSchema.safeParse({ displayName, email, password });
      if (!parsed.success) {
        const flat = parsed.error.flatten().fieldErrors;
        setFieldErrors({
          displayName: flat.displayName?.[0],
          email: flat.email?.[0],
          password: flat.password?.[0],
        });
        return;
      }

      setSubmitting(true);
      try {
        const result = await signUp({
          displayName: parsed.data.displayName,
          email: parsed.data.email,
          password: parsed.data.password,
        });

        if (result.requiresEmailConfirmation) {
          setPendingConfirmationEmail(parsed.data.email);
        } else {
          navigate(redirectTarget, { replace: true });
        }
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : 'Unable to create account. Please try again.',
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Forgot password mode
    const parsed = resetPasswordRequestSchema.safeParse({ email });
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setFieldErrors({ email: flat.email?.[0] });
      return;
    }

    setSubmitting(true);
    try {
      await requestPasswordReset(parsed.data.email);
      setResetSentEmail(parsed.data.email);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to send reset email. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (pendingConfirmationEmail) {
    return (
      <div className="mx-auto my-6 w-full max-w-[440px] rounded-panel-lg border border-border bg-surface p-7 sm:p-8">
        <div className="flex h-11 w-11 items-center justify-center rounded-panel border border-border bg-surface-2 text-accent">
          <Mail className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="type-page-title mt-4 text-text">Check your email</h1>
        <p className="type-body-sm mt-2 text-text-muted">
          We sent a confirmation link to{' '}
          <span className="font-medium text-text">{pendingConfirmationEmail}</span>. Open the link
          in your inbox to activate your account, then sign in.
        </p>
        <button
          type="button"
          onClick={() => switchMode('signin')}
          className="type-button mt-6 w-full rounded-control bg-accent px-4 py-3 text-on-accent transition-opacity hover:opacity-90"
        >
          Back to Sign in
        </button>
      </div>
    );
  }

  if (resetSentEmail) {
    return (
      <div className="mx-auto my-6 w-full max-w-[440px] rounded-panel-lg border border-border bg-surface p-7 sm:p-8">
        <div className="flex h-11 w-11 items-center justify-center rounded-panel border border-border bg-surface-2 text-accent">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="type-page-title mt-4 text-text">Reset link sent</h1>
        <p className="type-body-sm mt-2 text-text-muted">
          If an account exists for <span className="font-medium text-text">{resetSentEmail}</span>,
          you will receive a password reset email shortly.
        </p>
        <button
          type="button"
          onClick={() => switchMode('signin')}
          className="type-button mt-6 w-full rounded-control bg-accent px-4 py-3 text-on-accent transition-opacity hover:opacity-90"
        >
          Back to Sign in
        </button>
      </div>
    );
  }

  const heading =
    mode === 'signin'
      ? 'Welcome back'
      : mode === 'signup'
        ? 'Create your account'
        : 'Reset your password';

  return (
    <div className="mx-auto my-6 w-full max-w-[440px] rounded-panel-lg border border-border bg-surface p-7 sm:p-8">
      {/* Brand mark */}
      <div className="flex items-center gap-2.5">
        <span
          className="inline-flex h-[18px] w-[26px] items-center justify-center rounded-[5px] bg-accent"
          aria-hidden="true"
        >
          <svg viewBox="0 0 12 12" className="h-2.5 w-2.5 fill-on-accent">
            <path d="M3 2.2L10 6L3 9.8V2.2Z" />
          </svg>
        </span>
        <span className="type-wordmark text-text">STREAMTUBE</span>
      </div>

      {/* Segmented control */}
      {mode !== 'forgot' && (
        <div
          role="tablist"
          aria-label="Authentication mode"
          className="mt-6 grid grid-cols-2 rounded-control border border-border bg-surface-2 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            onClick={() => switchMode('signin')}
            className={`type-body-sm rounded-[6px] py-2 font-semibold transition-colors ${
              mode === 'signin' ? 'bg-surface text-text' : 'text-text-muted hover:text-text'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            onClick={() => switchMode('signup')}
            className={`type-body-sm rounded-[6px] py-2 font-semibold transition-colors ${
              mode === 'signup' ? 'bg-surface text-text' : 'text-text-muted hover:text-text'
            }`}
          >
            Sign up
          </button>
        </div>
      )}

      <h1 className="type-page-title mt-6 text-text">{heading}</h1>
      {mode === 'forgot' && (
        <p className="type-body-sm mt-1.5 text-text-muted">
          Enter your account email and we will send you a password reset link.
        </p>
      )}

      {formError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-control border border-accent/60 bg-accent/10 px-3.5 py-2.5 text-sm text-text"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-5 flex flex-col gap-4">
        {mode === 'signup' && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="auth-display-name" className="type-body-sm font-medium text-text">
              Display name
            </label>
            <input
              id="auth-display-name"
              name="displayName"
              type="text"
              autoComplete="name"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your channel or display name"
              aria-invalid={Boolean(fieldErrors.displayName)}
              aria-describedby={fieldErrors.displayName ? 'auth-display-name-error' : undefined}
              className="type-body-sm h-11 rounded-control border border-border bg-surface-2 px-3.5 text-text placeholder:text-text-muted focus:border-text-muted focus:outline-none"
            />
            {fieldErrors.displayName && (
              <p id="auth-display-name-error" className="text-xs text-accent">
                {fieldErrors.displayName}
              </p>
            )}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="auth-email" className="type-body-sm font-medium text-text">
            Email
          </label>
          <input
            id="auth-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
            className="type-body-sm h-11 rounded-control border border-border bg-surface-2 px-3.5 text-text placeholder:text-text-muted focus:border-text-muted focus:outline-none"
          />
          {fieldErrors.email && (
            <p id="auth-email-error" className="text-xs text-accent">
              {fieldErrors.email}
            </p>
          )}
        </div>

        {mode !== 'forgot' && (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="auth-password" className="type-body-sm font-medium text-text">
                Password
              </label>
              {mode === 'signin' && (
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="text-xs font-medium text-text-muted hover:text-text"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <input
              id="auth-password"
              name="password"
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter your password'}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'auth-password-error' : undefined}
              className="type-body-sm h-11 rounded-control border border-border bg-surface-2 px-3.5 text-text placeholder:text-text-muted focus:border-text-muted focus:outline-none"
            />
            {fieldErrors.password && (
              <p id="auth-password-error" className="text-xs text-accent">
                {fieldErrors.password}
              </p>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="type-button mt-2 h-11 w-full rounded-control bg-accent px-4 text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting
            ? mode === 'signin'
              ? 'Signing in...'
              : mode === 'signup'
                ? 'Creating account...'
                : 'Sending link...'
            : mode === 'signin'
              ? 'Sign in'
              : mode === 'signup'
                ? 'Create account'
                : 'Send reset link'}
        </button>

        {mode === 'forgot' && (
          <button
            type="button"
            onClick={() => switchMode('signin')}
            className="type-body-sm mt-1 text-center text-text-muted hover:text-text"
          >
            Back to Sign in
          </button>
        )}
      </form>
    </div>
  );
}
