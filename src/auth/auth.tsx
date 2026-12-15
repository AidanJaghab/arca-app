import type { Session as AuthSession, User } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { cloudConfigured, supabase } from '@/lib/supabase';

WebBrowser.maybeCompleteAuthSession();

type Result = string | null;

type Auth = {
  configured: boolean;
  ready: boolean;
  user: User | null;
  appleAvailable: boolean;
  googleEnabled: boolean;
  signIn: (email: string, password: string) => Promise<Result>;
  signUp: (email: string, password: string) => Promise<Result>;
  resetPassword: (email: string) => Promise<Result>;
  signInWithApple: () => Promise<Result>;
  signInWithGoogle: () => Promise<Result>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<Result>;
};

const Context = createContext<Auth | null>(null);

const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.');

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [ready, setReady] = useState(!cloudConfigured);
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [providers, setProviders] = useState<{ apple: boolean; google: boolean }>({ apple: false, google: false });

  useEffect(() => {
    const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
    const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;
    if (!cloudConfigured || !url || !key) return;
    fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
      .then((r) => r.json())
      .then((s) => setProviders({ apple: Boolean(s?.external?.apple), google: Boolean(s?.external?.google) }))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .finally(() => setReady(true));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'ios' || Constants.expoConfig?.extra?.appleSignIn === false) return;
    AppleAuthentication.isAvailableAsync()
      .then(setAppleAvailable)
      .catch(() => setAppleAvailable(false));
  }, []);

  const auth = useMemo<Auth>(
    () => ({
      configured: cloudConfigured,
      ready,
      user: session?.user ?? null,
      appleAvailable: appleAvailable && providers.apple,
      googleEnabled: providers.google,
      signIn: async (email, password) => {
        if (!supabase) return 'Accounts are not set up yet.';
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        return error?.message ?? null;
      },
      signUp: async (email, password) => {
        if (!supabase) return 'Accounts are not set up yet.';
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
        if (error) return error.message;
        return data.session ? null : 'Check your email to confirm your account, then sign in.';
      },
      resetPassword: async (email) => {
        if (!supabase) return 'Accounts are not set up yet.';
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: Linking.createURL('reset-password'),
        });
        return error?.message ?? 'Check your email for a reset link.';
      },
      signInWithApple: async () => {
        if (!supabase) return 'Accounts are not set up yet.';
        try {
          const credential = await AppleAuthentication.signInAsync({
            requestedScopes: [
              AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
              AppleAuthentication.AppleAuthenticationScope.EMAIL,
            ],
          });
          if (!credential.identityToken) return 'Apple did not return a sign-in token.';
          const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken });
          return error?.message ?? null;
        } catch (e) {
          if (e && typeof e === 'object' && 'code' in e && e.code === 'ERR_REQUEST_CANCELED') return null;
          return message(e);
        }
      },
      signInWithGoogle: async () => {
        if (!supabase) return 'Accounts are not set up yet.';
        try {
          const redirectTo = Linking.createURL('auth-callback');
          const { data, error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo, skipBrowserRedirect: true },
          });
          if (error || !data.url) return error?.message ?? 'Could not start Google sign-in.';
          const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
          if (result.type !== 'success') return null;
          const code = new URL(result.url).searchParams.get('code');
          if (!code) return 'Google sign-in did not finish.';
          const exchange = await supabase.auth.exchangeCodeForSession(code);
          return exchange.error?.message ?? null;
        } catch (e) {
          return message(e);
        }
      },
      signOut: async () => {
        await supabase?.auth.signOut();
      },
      deleteAccount: async () => {
        if (!supabase) return 'Accounts are not set up yet.';
        const { error } = await supabase.rpc('delete_account');
        if (error) return error.message;
        await supabase.auth.signOut();
        return null;
      },
    }),
    [ready, session, appleAvailable, providers],
  );

  return <Context.Provider value={auth}>{children}</Context.Provider>;
}

export function useAuth() {
  const auth = useContext(Context);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
}
