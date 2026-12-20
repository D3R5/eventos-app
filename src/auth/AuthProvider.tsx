import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import type { AuthService, AuthSession } from '../contracts';
import { clearCachePrefix } from '../lib/cache';
import { services } from '../services';
import { supabase } from '../services/supabase/client';

interface AuthContextValue extends Pick<AuthService, 'register' | 'login' | 'logout'> {
  session: AuthSession | null;
  isLoading: boolean;
  error: Error | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const auth = services.auth;
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let active = true;
    let receivedChange = false;

    const unsubscribe = auth.subscribeToSession((nextSession) => {
      if (!active) return;
      receivedChange = true;
      setSession(nextSession);
      setError(null);
      setIsLoading(false);
    });

    void auth.getSession().then((initialSession) => {
      if (!active || receivedChange) return;
      setSession(initialSession);
      setIsLoading(false);
    }, (cause: unknown) => {
      if (!active || receivedChange) return;
      setError(cause instanceof Error ? cause : new Error('No se pudo recuperar la sesión.'));
      setIsLoading(false);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [auth]);

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    const syncAutoRefresh = (state: string | null | undefined) => {
      if (state === 'active') void client.auth.startAutoRefresh();
      else void client.auth.stopAutoRefresh();
    };
    syncAutoRefresh(AppState.currentState);
    const subscription = AppState.addEventListener('change', syncAutoRefresh);
    return () => {
      subscription.remove();
      void client.auth.stopAutoRefresh();
    };
  }, []);

  const logout = useCallback(async () => {
    const current = await auth.getSession().catch(() => session);
    await auth.logout();
    if (current) await clearCachePrefix(`u:${current.user.id}:`);
  }, [auth, session]);

  const value = useMemo<AuthContextValue>(() => ({
    session, isLoading, error,
    register: auth.register,
    login: auth.login,
    logout,
  }), [auth, error, isLoading, logout, session]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth requiere un AuthProvider.');
  return context;
}
