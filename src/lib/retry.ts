import { ServiceError } from '@/contracts';

export type RetryOptions = {
  /** Intentos totales, incluido el primero. Por defecto 3. */
  attempts?: number;
  /** Espera base en ms; se duplica en cada intento (backoff exponencial). */
  baseDelayMs?: number;
  /** Tope de espera entre intentos. */
  maxDelayMs?: number;
  /**
   * Las operaciones no idempotentes (por ejemplo `create`) no se reintentan solas:
   * un reintento podría duplicar el evento. Deja `false` y reintenta por acción del usuario.
   */
  idempotent?: boolean;
  /** Bandera de cancelación (por ejemplo un ref del componente al desmontar). */
  signal?: { cancelled: boolean };
};

export type RetryCallbacks = {
  /** Se llama antes de esperar, con el número de intento fallido (1-based) y el error. */
  onRetry?: (attempt: number, error: unknown, delayMs: number) => void;
};

/** Los errores de negocio/validación de la API no se reintentan; los de red sí. */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof ServiceError) return false;
  return true;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Ejecuta una operación con reintentos controlados y espera progresiva.
 * - No reintenta `ServiceError` (códigos del contrato: datos inválidos, permisos, etc.).
 * - No reintenta operaciones marcadas como no idempotentes.
 * - Respeta `signal.cancelled` antes de cada intento y después de cada espera.
 */
export async function withRetry<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {},
  callbacks: RetryCallbacks = {},
): Promise<T> {
  const { attempts = 3, baseDelayMs = 400, maxDelayMs = 4000, idempotent = true, signal } = options;
  const maxAttempts = idempotent ? Math.max(1, attempts) : 1;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (signal?.cancelled) throw lastError ?? new Error('Operación cancelada.');
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isRetryableError(error) || attempt === maxAttempts) throw error;
      const delay = Math.min(baseDelayMs * 2 ** (attempt - 1), maxDelayMs);
      callbacks.onRetry?.(attempt, error, delay);
      await wait(delay);
      if (signal?.cancelled) throw error;
    }
  }

  throw lastError;
}
