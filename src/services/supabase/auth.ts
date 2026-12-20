import { isAuthSessionMissingError } from '@supabase/supabase-js';
import type { Session, SupabaseClient, User } from '@supabase/supabase-js';
import { ServiceError } from '../../contracts';
import type { AuthService, AuthSession, UserProfile } from '../../contracts';
import type { Database } from './database';
import { translateError } from './errors';

function toProfile(user: User): UserProfile {
  const displayName: unknown = user.user_metadata.display_name;
  return {
    id: user.id,
    email: user.email ?? '',
    displayName: (typeof displayName === 'string' && displayName.trim()) || 'Usuario',
  };
}

function toSession(session: Session | null): AuthSession | null {
  return session && { user: toProfile(session.user) };
}

export function createSupabaseAuth(client: SupabaseClient<Database>): AuthService {
  return {
    async register(input) {
      const email = input.email.trim().toLowerCase();
      const displayName = input.displayName.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !displayName || input.password.length < 8) {
        throw new ServiceError('INVALID_INPUT', 'Ingresa un nombre, un correo válido y una contraseña de al menos 8 caracteres.');
      }

      const { data, error } = await client.auth.signUp({
        email,
        password: input.password,
        options: { data: { display_name: displayName } },
      });
      if (error) throw translateError(error, 'No se pudo completar el registro.');
      if (!data.user) throw new Error('Supabase no devolvió el usuario registrado.');
      return { user: toProfile(data.user), session: toSession(data.session) };
    },
    async login(input) {
      const { data, error } = await client.auth.signInWithPassword({
        email: input.email.trim().toLowerCase(),
        password: input.password,
      });
      if (error) throw translateError(error, 'No se pudo iniciar sesión.');
      return { user: toProfile(data.session.user) };
    },
    async logout() {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error && !isAuthSessionMissingError(error)) {
        throw translateError(error, 'No se pudo cerrar la sesión.');
      }
    },
    async getSession() {
      const { data, error } = await client.auth.getSession();
      if (error && isAuthSessionMissingError(error)) return null;
      if (error) throw translateError(error, 'No se pudo recuperar la sesión.');
      return toSession(data.session);
    },
    subscribeToSession(listener) {
      const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
        if (event !== 'INITIAL_SESSION') listener(toSession(session));
      });
      return () => subscription.unsubscribe();
    },
  };
}

export async function requireUserId(client: SupabaseClient<Database>): Promise<string> {
  const { data, error } = await client.auth.getSession();
  if (error && !isAuthSessionMissingError(error)) {
    throw translateError(error, 'No se pudo verificar la sesión.');
  }
  if (!data.session?.user.id) throw new ServiceError('UNAUTHENTICATED', 'Inicia sesión para continuar.');
  return data.session.user.id;
}
