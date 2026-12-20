import { createContext, use, useCallback, useMemo, type ReactNode } from 'react';

import { useAuth } from '@/auth/AuthProvider';
import type { AuthSession, LoginInput, RegisterInput, RegistrationResult } from '@/contracts';

type SessionContextValue = {
  session: AuthSession | null;
  /** true mientras se lee la sesión guardada al abrir la app. */
  loading: boolean;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<RegistrationResult>;
  logout: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

/** Adapta el contexto de Auth al contrato de sesión que usan las pantallas. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const { session, isLoading: loading, login: authenticate, register, logout } = useAuth();
  const login = useCallback(async (input: LoginInput) => {
    await authenticate(input);
  }, [authenticate]);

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
