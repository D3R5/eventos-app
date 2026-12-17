import { ServiceError } from '../../contracts';
import type { AuthService, AuthSession, UserProfile } from '../../contracts';

export const demoAccount = {
  email: 'organizador@example.test',
  password: 'eventos-demo',
  displayName: 'Organizador demo',
} as const;

export const demoOrganizerId = 'mock-user-1';

export function createMockAuth() {
  const accounts = new Map<string, { user: UserProfile; password: string }>([
    [
      demoAccount.email,
      {
        user: {
          id: demoOrganizerId,
          email: demoAccount.email,
          displayName: demoAccount.displayName,
        },
        password: demoAccount.password,
      },
    ],
  ]);
  let nextUserId = 2;
  let currentUser: UserProfile | null = null;
  const listeners = new Set<(session: AuthSession | null) => void>();

  const getSession = (): AuthSession | null =>
    currentUser ? { user: { ...currentUser } } : null;

  function setUser(user: UserProfile | null) {
    currentUser = user;
    for (const listener of listeners) {
      const session = getSession();
      queueMicrotask(() => {
        if (listeners.has(listener)) listener(session);
      });
    }
  }

  const auth: AuthService = {
    async register(input) {
      const email = input.email.trim().toLowerCase();
      const displayName = input.displayName.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !displayName || input.password.length < 8) {
        throw new ServiceError('INVALID_INPUT', 'Ingresa un nombre, un correo válido y una contraseña de al menos 8 caracteres.');
      }
      if (accounts.has(email)) throw new ServiceError('CONFLICT', 'El correo ya está registrado.');

      const user = { id: `mock-user-${nextUserId++}`, email, displayName };
      accounts.set(email, { user, password: input.password });
      setUser(user);
      return { user: { ...user }, session: getSession() };
    },
    async login(input) {
      const account = accounts.get(input.email.trim().toLowerCase());
      if (!account || input.password !== account.password) {
        throw new ServiceError('INVALID_CREDENTIALS', 'El correo o la contraseña son incorrectos.');
      }
      setUser(account.user);
      return { user: { ...account.user } };
    },
    async logout() {
      if (currentUser) setUser(null);
    },
    async getSession() {
      return getSession();
    },
    subscribeToSession(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };

  function requireUserId(): string {
    if (!currentUser) throw new ServiceError('UNAUTHENTICATED', 'Inicia sesión para continuar.');
    return currentUser.id;
  }

  return { auth, requireUserId, getUserId: () => currentUser?.id ?? null };
}
