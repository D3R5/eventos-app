import { ServiceError } from '../../contracts';

interface BackendError {
  code?: string;
  status?: number | string;
  statusCode?: number | string;
}

export function translateError(error: BackendError, fallback: string): Error {
  switch (error.code) {
    case 'email_not_confirmed':
      return new ServiceError('UNAUTHENTICATED', 'Confirma tu correo antes de iniciar sesión.');
    case 'invalid_credentials':
      return new ServiceError('INVALID_CREDENTIALS', 'El correo o la contraseña son incorrectos.');
    case 'session_not_found':
    case 'session_expired':
    case 'refresh_token_not_found':
    case 'refresh_token_already_used':
    case 'bad_jwt':
    case 'PGRST301':
    case 'PGRST303':
      return new ServiceError('UNAUTHENTICATED', 'Inicia sesión nuevamente para continuar.');
    case '42501':
    case 'AccessDenied':
      return new ServiceError('FORBIDDEN', 'No tienes permiso para realizar esta operación.');
    case '23505':
    case 'user_already_exists':
    case 'email_exists':
    case 'ResourceAlreadyExists':
      return new ServiceError('CONFLICT', 'El registro ya existe.');
    case '23503':
    case 'NoSuchKey':
    case 'NoSuchBucket':
      return new ServiceError('NOT_FOUND', 'No se encontró el recurso relacionado.');
    case '23502':
    case '23514':
    case '22007':
    case '22008':
    case '22P02':
    case 'weak_password':
    case 'validation_failed':
    case 'email_address_invalid':
    case 'InvalidMimeType':
    case 'EntityTooLarge':
      return new ServiceError('INVALID_INPUT', 'Revisa los datos ingresados y vuelve a intentar.');
  }

  switch (Number(error.statusCode ?? error.status)) {
    case 401:
      return new ServiceError('UNAUTHENTICATED', 'Inicia sesión para continuar.');
    case 403:
      return new ServiceError('FORBIDDEN', 'No tienes permiso para realizar esta operación.');
    case 404:
      return new ServiceError('NOT_FOUND', 'No se encontró el recurso solicitado.');
    case 409:
      return new ServiceError('CONFLICT', 'El registro ya existe.');
    case 413:
      return new ServiceError('INVALID_INPUT', 'El archivo supera el tamaño permitido.');
    case 429:
      return new Error('Se alcanzó el límite de solicitudes. Espera antes de volver a intentar.');
    default:
      return new Error(fallback);
  }
}
