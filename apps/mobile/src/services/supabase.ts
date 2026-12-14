import 'expo-sqlite/localStorage/install';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

// Expo only inlines EXPO_PUBLIC_* variables when they are read as literal
// `process.env.NAME` expressions, so they cannot be looked up dynamically.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
const devUserEmail = process.env.EXPO_PUBLIC_DEV_USER_EMAIL ?? '';
const devUserPassword = process.env.EXPO_PUBLIC_DEV_USER_PASSWORD ?? '';

/** All four values are required; with any missing the app runs on the bundled catalog. */
export const isSupabaseConfigured =
  supabaseUrl !== '' && supabaseKey !== '' && devUserEmail !== '' && devUserPassword !== '';

let client: SupabaseClient | null = null;

export const getSupabase = (): SupabaseClient => {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }
  if (client === null) {
    client = createClient(supabaseUrl, supabaseKey, {
      auth: {
        storage: localStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
    const auth = client.auth;
    AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void auth.startAutoRefresh();
      } else {
        void auth.stopAutoRefresh();
      }
    });
  }
  return client;
};

let signIn: Promise<string> | null = null;

/**
 * Until there is a sign-in screen, every request runs as one development user.
 * Returns that user's id, signing in only when no stored session exists.
 */
export const ensureDevUserId = (): Promise<string> => {
  if (signIn === null) {
    signIn = signInDevUser().catch((error: unknown) => {
      signIn = null;
      throw error;
    });
  }
  return signIn;
};

const signInDevUser = async (): Promise<string> => {
  const auth = getSupabase().auth;
  const { data: sessionData } = await auth.getSession();
  if (sessionData.session !== null) {
    return sessionData.session.user.id;
  }
  const { data, error } = await auth.signInWithPassword({
    email: devUserEmail,
    password: devUserPassword,
  });
  if (error !== null) {
    throw new Error(`Could not sign in the development user: ${error.message}`);
  }
  return data.user.id;
};
