import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { AuthSession, LoginInput, RegisterInput, RegistrationResult } from '@/contracts';
import { clearCachePrefix } from '@/lib/cache';
import { services } from '@/services';

type SessionContextValue = {
  session: AuthSession | null;
  /** true mientras se lee la sesión guardada al abrir la app. */
  loading: boolean;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<RegistrationResult>;
  logout: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

/** Expone la sesión a toda la interfaz. La lógica de autenticación vive en `services.auth` (Diego). */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const unsubscribe = services.auth.subscribeToSession((next) => {
      if (active) setSession(next);
    });
    services.auth
      .getSession()
      .then((current) => {
        if (active) setSession(current);
      })
      .catch(() => {
        if (active) setSession(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const login = useCallback(async (input: LoginInput) => {
    setSession(await services.auth.login(input));
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const result = await services.auth.register(input);
    if (result.session) setSession(result.session);
    return result;
  }, []);

  const logout = useCallback(async () => {
    // Al cerrar sesión se borra la caché local de ese usuario para que otra cuenta no la lea.
    const current = await services.auth.getSession().catch(() => null);
    await services.auth.logout();
    setSession(null);
    if (current) await clearCachePrefix(`u:${current.user.id}:`);
  }, []);

  const value = useMemo(
    () => ({ session, loading, login, register, logout }),
    [session, loading, login, register, logout],
  );

  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): SessionContextValue {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession debe usarse dentro de <SessionProvider>.');
  return value;
}
