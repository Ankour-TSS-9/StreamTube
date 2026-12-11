import { useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, KeyRound } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { usePageMeta } from '../hooks/usePageMeta';
import { resetPasswordConfirmSchema } from '../lib/validators';
import { Skeleton } from '../components/ui/Skeleton';

interface ResetFieldErrors {
  password?: string;
  confirmPassword?: string;
}

export default function AuthReset() {
  const { session, loading, isConfigured, isPasswordRecovery, updatePassword } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  usePageMeta({
    title: 'Set new password',
    description: 'Choose a new password for your StreamTube account.',
  });

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<ResetFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [updated, setUpdated] = useState(false);

  const urlError = useMemo(() => {
    const searchParams = new URLSearchParams(location.search);
    const hashParams = new URLSearchParams(location.hash.replace(/^#/, ''));
    return (
      searchParams.get('error_description') ||
      hashParams.get('error_description') ||
      searchParams.get('error') ||
      hashParams.get('error')
    );
  }, [location.hash, location.search]);

  if (loading) {
    return (
      <div className="mx-auto my-8 w-full max-w-[440px]">
        <Skeleton className="h-[340px] w-full rounded-panel-lg" />
      </div>
    );
  }

  if (updated) {
    return (
      <div className="mx-auto my-6 w-full max-w-[440px] rounded-panel-lg border border-border bg-surface p-7 sm:p-8">
        <div className="flex h-11 w-11 items-center justify-center rounded-panel border border-border bg-surface-2 text-accent">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="type-page-title mt-4 text-text">Password updated</h1>
        <p className="type-body-sm mt-2 text-text-muted">
          Your StreamTube password has been changed. You are signed in and ready to continue.
        </p>
        <button
          type="button"
          onClick={() => navigate('/', { replace: true })}
          className="type-button mt-6 w-full rounded-control bg-accent px-4 py-3 text-on-accent transition-opacity hover:opacity-90"
        >
          Continue to Home
        </button>
      </div>
    );
  }

  const canReset = Boolean(session || isPasswordRecovery) && !urlError;

  if (!canReset) {
    return (
      <div className="mx-auto my-6 w-full max-w-[440px] rounded-panel-lg border border-border bg-surface p-7 sm:p-8">
        <div className="flex h-11 w-11 items-center justify-center rounded-panel border border-border bg-surface-2 text-accent">
          <AlertCircle className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="type-page-title mt-4 text-text">Reset link unavailable</h1>
        <p className="type-body-sm mt-2 text-text-muted">
          {urlError
            ? urlError
            : !isConfigured
              ? 'Supabase environment variables are missing. Configure .env.local first.'
              : 'This password reset link is invalid or has expired. Request a new link from the Sign in page.'}
        </p>
        <Link
          to="/auth"
          className="type-button mt-6 inline-flex w-full items-center justify-center rounded-control bg-accent px-4 py-3 text-on-accent transition-opacity hover:opacity-90"
        >
          Go to Sign in
        </Link>
      </div>
    );
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    setFieldErrors({});
    setFormError(null);

    const parsed = resetPasswordConfirmSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setFieldErrors({
        password: flat.password?.[0],
        confirmPassword: flat.confirmPassword?.[0],
      });
      return;
    }

    setSubmitting(true);
    try {
      await updatePassword(parsed.data.password);
      setUpdated(true);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to update password. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto my-6 w-full max-w-[440px] rounded-panel-lg border border-border bg-surface p-7 sm:p-8">
      <div className="flex h-11 w-11 items-center justify-center rounded-panel border border-border bg-surface-2 text-text">
        <KeyRound className="h-5 w-5" aria-hidden="true" />
      </div>
      <h1 className="type-page-title mt-4 text-text">Set a new password</h1>
      <p className="type-body-sm mt-1.5 text-text-muted">
        Choose a new password with at least 8 characters.
      </p>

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
        <div className="flex flex-col gap-1.5">
          <label htmlFor="reset-password" className="type-body-sm font-medium text-text">
            New password
          </label>
          <input
            id="reset-password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? 'reset-password-error' : undefined}
            className="type-body-sm h-11 rounded-control border border-border bg-surface-2 px-3.5 text-text placeholder:text-text-muted focus:border-text-muted focus:outline-none"
          />
          {fieldErrors.password && (
            <p id="reset-password-error" className="text-xs text-accent">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="reset-confirm-password" className="type-body-sm font-medium text-text">
            Confirm new password
          </label>
          <input
            id="reset-confirm-password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your password"
            aria-invalid={Boolean(fieldErrors.confirmPassword)}
            aria-describedby={
              fieldErrors.confirmPassword ? 'reset-confirm-password-error' : undefined
            }
            className="type-body-sm h-11 rounded-control border border-border bg-surface-2 px-3.5 text-text placeholder:text-text-muted focus:border-text-muted focus:outline-none"
          />
          {fieldErrors.confirmPassword && (
            <p id="reset-confirm-password-error" className="text-xs text-accent">
              {fieldErrors.confirmPassword}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="type-button mt-2 h-11 w-full rounded-control bg-accent px-4 text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Updating password...' : 'Update password'}
        </button>
      </form>
    </div>
  );
}
