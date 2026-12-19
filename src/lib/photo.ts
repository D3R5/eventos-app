import { services } from '@/services';

/** URIs locales que devuelve el selector de imágenes o el compresor. */
const LOCAL_URI = /^(file|content|ph|assets-library):\/\//i;

export function isLocalImageUri(uri: string | null): uri is string {
  return uri !== null && LOCAL_URI.test(uri);
}

/**
 * Subida diferida: el formulario guarda temporalmente la URI local comprimida en
 * `photoPath`. Justo antes de crear o actualizar, esto la sube con
 * `services.storage.uploadEventImage` y devuelve el `path` que exige el contrato.
 * Si ya es un path del backend (por ejemplo al editar sin cambiar la foto), no hace nada.
 *
 * Se sube al guardar para no dejar archivos huérfanos si se cancela el formulario.
 */
export async function resolvePhotoPath(photoPath: string | null | undefined): Promise<string | null> {
  if (!photoPath || !isLocalImageUri(photoPath)) return photoPath ?? null;
  const stored = await services.storage.uploadEventImage({ uri: photoPath, mimeType: 'image/jpeg' });
  return stored.path;
}
