import { ServiceError } from '@/contracts';

/** Convierte cualquier error en un mensaje que se puede mostrar al usuario. */
export function errorMessage(error: unknown): string {
  if (error instanceof ServiceError) return error.message;
  return 'No pudimos completar la acción. Revisa tu conexión e inténtalo de nuevo.';
}
