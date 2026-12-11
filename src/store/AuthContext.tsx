import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

interface SignUpResult {
  requiresEmailConfirmation: boolean;
}

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  signUp: (email: string, password: string, fullName: string) => Promise<SignUpResult>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateFullName: (fullName: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = useCallback(async (
    email: string,
    password: string,
    fullName: string,
  ): Promise<SignUpResult> => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    if (error) throw error;

    setSession(data.session);
    return { requiresEmailConfirmation: data.session === null };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (!data.session) {
      throw new Error('Please confirm your email before signing in.');
    }

    setSession(data.session);
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) throw error;
    setSession(null);
  }, []);

  const updateFullName = useCallback(async (fullName: string) => {
    const trimmedName = fullName.trim();
    if (!trimmedName) throw new Error('Enter your name before saving.');
    if (!session) throw new Error('Sign in again to update your account.');

    const { data, error } = await supabase.auth.updateUser({
      data: { full_name: trimmedName },
    });
    if (error) throw error;

    if (data.user) {
      setSession((current) => current ? { ...current, user: data.user } : current);
    }
  }, [session]);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      isLoading,
      signUp,
      signIn,
      signOut,
      updateFullName,
    }),
    [session, isLoading, signUp, signIn, signOut, updateFullName],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}

export function getAuthErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) return 'Authentication failed. Please try again.';

  const message = error.message.toLowerCase();
  if (message.includes('invalid login credentials')) {
    return 'Email or password is incorrect.';
  }
  if (message.includes('email not confirmed') || message.includes('email not verified')) {
    return 'Please confirm your email before signing in. Check your inbox for the confirmation link.';
  }
  if (message.includes('password should be at least')) {
    return 'Choose a longer password and try again.';
  }
  if (message.includes('user already registered')) {
    return 'We could not create the account. If you already have an account, try signing in.';
  }

  return error.message;
}
