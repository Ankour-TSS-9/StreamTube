import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, ImagePlus } from 'lucide-react';
import { Avatar } from '../components/ui/Avatar';
import { useUpdateProfile } from '../hooks/useAccount';
import { useAuth } from '../hooks/useAuth';
import { usePageMeta } from '../hooks/usePageMeta';
import { deriveFallbackDisplayName } from '../lib/format';
import { profileSettingsSchema, validateAvatarFile } from '../lib/validators';

export default function Settings() {
  const { user, profile } = useAuth();
  const updateProfile = useUpdateProfile();
  const avatarInputRef = useRef<HTMLInputElement>(null);

  usePageMeta({
    title: 'Settings',
    description: 'Manage your StreamTube profile, display name, and avatar.',
  });

  const initialName = profile?.display_name ?? deriveFallbackDisplayName(user);
  const [displayName, setDisplayName] = useState(initialName);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile?.display_name ?? deriveFallbackDisplayName(user));
  }, [profile?.display_name, user]);

  useEffect(() => {
    if (!avatarFile || typeof URL.createObjectURL !== 'function') {
      setAvatarPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(avatarFile);
    setAvatarPreviewUrl(url);
    return () => {
      if (typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(url);
      }
    };
  }, [avatarFile]);

  const handleAvatarSelect = (file: File | undefined | null) => {
    if (!file) return;
    setSaveMessage(null);
    const check = validateAvatarFile(file);
    if (!check.valid) {
      setAvatarError(check.error ?? 'Invalid avatar image.');
      return;
    }
    setAvatarError(null);
    setAvatarFile(file);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (updateProfile.isPending) return;

    setFieldError(null);
    setSaveMessage(null);

    const parsed = profileSettingsSchema.safeParse({ displayName });
    if (!parsed.success) {
      setFieldError(parsed.error.flatten().fieldErrors.displayName?.[0] ?? 'Invalid display name.');
      return;
    }

    try {
      await updateProfile.mutateAsync({
        displayName: parsed.data.displayName,
        avatarFile,
        currentAvatarUrl: profile?.avatar_url,
      });
      setAvatarFile(null);
      setSaveMessage('Profile updated.');
    } catch (err) {
      setFieldError(err instanceof Error ? err.message : 'Unable to save profile.');
    }
  };

  return (
    <div className="mx-auto w-full max-w-[640px]">
      <h1 className="type-page-title text-text">Settings</h1>
      <p className="type-body-sm mt-1 text-text-muted">
        Manage your StreamTube channel display name and avatar.
      </p>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-6 flex flex-col gap-6 rounded-panel-lg border border-border bg-surface p-6 sm:p-8"
      >
        {/* Avatar picker */}
        <div className="flex flex-wrap items-center gap-5">
          <Avatar
            name={displayName || 'User'}
            src={avatarPreviewUrl ?? profile?.avatar_url}
            size="lg"
          />
          <div className="flex flex-col gap-1.5">
            <input
              ref={avatarInputRef}
              id="settings-avatar-file"
              type="file"
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              onChange={(e) => handleAvatarSelect(e.target.files?.[0])}
              className="sr-only"
            />
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              className="type-body-sm inline-flex w-fit items-center gap-2 rounded-pill border border-border bg-surface-2 px-4 py-1.5 font-medium text-text hover:border-text-muted"
            >
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              Change avatar
            </button>
            <p className="type-meta">JPG, PNG or WebP up to 2 MB</p>
            {avatarError && (
              <p role="alert" className="text-xs text-accent">
                {avatarError}
              </p>
            )}
          </div>
        </div>

        {/* Display name */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="settings-display-name" className="type-body-sm font-medium text-text">
            Display name
          </label>
          <input
            id="settings-display-name"
            type="text"
            required
            maxLength={50}
            value={displayName}
            onChange={(e) => {
              setDisplayName(e.target.value);
              if (fieldError) setFieldError(null);
              if (saveMessage) setSaveMessage(null);
            }}
            aria-invalid={Boolean(fieldError)}
            className="type-body-sm h-11 rounded-control border border-border bg-surface-2 px-3.5 text-text focus:border-text-muted focus:outline-none"
          />
          {fieldError && (
            <p role="alert" className="flex items-center gap-1.5 text-xs text-accent">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{fieldError}</span>
            </p>
          )}
        </div>

        {/* Read-only account email */}
        {user?.email && (
          <div className="flex flex-col gap-1.5">
            <span className="type-body-sm font-medium text-text">Account email</span>
            <p className="type-body-sm rounded-control border border-border bg-surface-2/60 px-3.5 py-2.5 text-text-muted">
              {user.email}
            </p>
          </div>
        )}

        {saveMessage && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-control border border-border bg-surface-2 px-3.5 py-2.5 text-sm text-text"
          >
            <CheckCircle2 className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>{saveMessage}</span>
          </div>
        )}

        <div className="flex justify-end border-t border-border pt-4">
          <button
            type="submit"
            disabled={updateProfile.isPending}
            className="type-button rounded-pill bg-accent px-6 py-2.5 text-sm text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {updateProfile.isPending ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
