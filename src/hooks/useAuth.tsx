import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { logActivity } from '../lib/activity';
import { deriveFallbackDisplayName } from '../lib/format';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { triggerWelcomeEmail } from '../lib/welcomeEmail';
import type { Profile } from '../types/database';

export interface SignUpInput {
  displayName: string;
  email: string;
  password: string;
}

export interface SignUpResult {
  requiresEmailConfirmation: boolean;
  session: Session | null;
}

export interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  isConfigured: boolean;
  isPasswordRecovery: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchProfile(userId: string): Promise<Profile | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('id, display_name, avatar_url, created_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) return null;
  return data as Profile | null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  const loadUserProfile = useCallback(async (activeUser: User | null) => {
    if (!activeUser) {
      setProfile(null);
      return;
    }
    const fetched = await fetchProfile(activeUser.id);
    if (fetched) {
      setProfile(fetched);
    } else {
      setProfile({
        id: activeUser.id,
        display_name: deriveFallbackDisplayName(activeUser),
        avatar_url: null,
        created_at: activeUser.created_at ?? new Date().toISOString(),
      });
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let isMounted = true;

    void supabase.auth.getSession().then(async ({ data }) => {
      if (!isMounted) return;
      const currentSession = data.session ?? null;
      setSession(currentSession);
      await loadUserProfile(currentSession?.user ?? null);
      if (isMounted) setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
      }
      setSession(nextSession);
      void loadUserProfile(nextSession?.user ?? null);

      const confirmedUser = nextSession?.user;
      if (
        event === 'SIGNED_IN' &&
        confirmedUser &&
        (confirmedUser.email_confirmed_at || confirmedUser.confirmed_at)
      ) {
        triggerWelcomeEmail(confirmedUser.id);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [loadUserProfile]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) {
      throw new Error('Authentication is unavailable until Supabase environment variables are set.');
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      throw new Error(error.message);
    }
    if (data.user) {
      logActivity(data.user.id, 'login', { method: 'password' });
    }
  }, []);

  const signUp = useCallback(async ({ displayName, email, password }: SignUpInput): Promise<SignUpResult> => {
    if (!supabase) {
      throw new Error('Authentication is unavailable until Supabase environment variables are set.');
    }
    const trimmedName = displayName.trim();
    const trimmedEmail = email.trim();

    const { data, error } = await supabase.auth.signUp({
      email: trimmedEmail,
      password,
      options: {
        data: {
          name: trimmedName,
        },
        emailRedirectTo: `${window.location.origin}/auth`,
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    // Supabase returns a user with an empty identities array if the email is already registered
    // when email confirmation is enabled.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error('An account with this email already exists. Please sign in instead.');
    }

    if (data.session?.user) {
      logActivity(data.session.user.id, 'sign_up', { method: 'password' });
      triggerWelcomeEmail(data.session.user.id);
      return { requiresEmailConfirmation: false, session: data.session };
    }

    return { requiresEmailConfirmation: true, session: null };
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw new Error(error.message);
    }
    setSession(null);
    setProfile(null);
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    if (!supabase) {
      throw new Error('Password reset is unavailable until Supabase environment variables are set.');
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/reset`,
    });
    if (error) {
      throw new Error(error.message);
    }
  }, []);

  const updatePassword = useCallback(async (newPassword: string) => {
    if (!supabase) {
      throw new Error('Password update is unavailable until Supabase environment variables are set.');
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      throw new Error(error.message);
    }
    setIsPasswordRecovery(false);
  }, []);

  const refreshProfile = useCallback(async () => {
    await loadUserProfile(session?.user ?? null);
  }, [loadUserProfile, session?.user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      isConfigured: isSupabaseConfigured,
      isPasswordRecovery,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      updatePassword,
      refreshProfile,
    }),
    [
      session,
      profile,
      loading,
      isPasswordRecovery,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      updatePassword,
      refreshProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
