import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import type { Database } from './database';

function configureClient() {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url && !key) return null;

  if (!url || !key || !/^sb_publishable_[\w-]+$/.test(key)) {
    throw new Error('Completa la URL y la clave publicable de Supabase en .env.local.');
  }

  let projectUrl: URL;
  try {
    projectUrl = new URL(url);
  } catch {
    throw new Error('La URL del proyecto Supabase no es válida.');
  }
  if (projectUrl.protocol !== 'https:' || projectUrl.username || projectUrl.password ||
      projectUrl.pathname !== '/' || projectUrl.search || projectUrl.hash) {
    throw new Error('Usa la URL base HTTPS del proyecto Supabase.');
  }

  return createClient<Database>(projectUrl.origin, key, {
    auth: {
      storage: AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
  });
}

export const supabase = configureClient();
