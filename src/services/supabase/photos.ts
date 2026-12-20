import { randomUUID } from 'expo-crypto';
import { File } from 'expo-file-system';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ServiceError } from '../../contracts';
import type { ImageStorage } from '../../contracts';
import { requireUserId } from './auth';
import type { Database } from './database';
import { translateError } from './errors';

const bucketName = 'event-photos';
const maxBytes = 5 * 1024 * 1024;
const signedUrlSeconds = 300;
const extensions = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

export async function signPhotoPaths(client: SupabaseClient<Database>, paths: string[]) {
  const uniquePaths = [...new Set(paths)];
  const urls = new Map<string, string>();
  if (uniquePaths.length === 0) return urls;

  const { data } = await client.storage.from(bucketName).createSignedUrls(uniquePaths, signedUrlSeconds);
  for (const photo of data ?? []) {
    if (photo.path && photo.signedUrl && !photo.error) urls.set(photo.path, photo.signedUrl);
  }
  return urls;
}

export function createSupabaseStorage(client: SupabaseClient<Database>): ImageStorage {
  return {
    async uploadEventImage(image) {
      const userId = await requireUserId(client);
      const uri = image.uri.trim();
      const mimeType = image.mimeType.trim().toLowerCase();
      const extension = extensions.get(mimeType);
      if (!/^(file|content):\/\/.+/i.test(uri) || !extension) {
        throw new ServiceError('INVALID_INPUT', 'Selecciona un archivo local JPEG, PNG o WebP.');
      }

      let bytes: ArrayBuffer;
      try {
        const file = new File(uri);
        if (file.size > maxBytes) {
          throw new ServiceError('INVALID_INPUT', 'La foto debe pesar como máximo 5 MiB.');
        }
        bytes = await file.arrayBuffer();
      } catch (error) {
        if (error instanceof ServiceError) throw error;
        throw new ServiceError('INVALID_INPUT', 'No se pudo leer el archivo de imagen local.');
      }
      if (bytes.byteLength === 0 || bytes.byteLength > maxBytes) {
        throw new ServiceError('INVALID_INPUT', 'La foto debe contener datos y pesar como máximo 5 MiB.');
      }

      const path = `${userId}/${randomUUID()}.${extension}`;
      const { error } = await client.storage.from(bucketName).upload(path, bytes, {
        contentType: mimeType,
        upsert: false,
      });
      if (error) throw translateError(error, 'No se pudo subir la foto.');
      const urls = await signPhotoPaths(client, [path]);
      return { path, url: urls.get(path) ?? uri };
    },
  };
}
