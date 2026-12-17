import { ServiceError } from '../../contracts';
import type { ImageStorage } from '../../contracts';

export function createMockStorage(requireUserId: () => string) {
  let nextImageId = 1;
  const images = new Map<string, { ownerId: string; url: string }>();

  const storage: ImageStorage = {
    async uploadEventImage(image) {
      const ownerId = requireUserId();
      const uri = image.uri.trim();
      if (!/^(file|content|ph|assets-library):\/\/.+/i.test(uri) ||
          !/^image\/[a-z0-9.+-]+$/i.test(image.mimeType)) {
        throw new ServiceError('INVALID_INPUT', 'Selecciona una imagen con una URI local y un tipo MIME de imagen.');
      }

      const path = `${ownerId}/image-${nextImageId++}`;
      images.set(path, { ownerId, url: uri });
      return { path, url: uri };
    },
  };

  function getOwnedImageUrl(path: string, ownerId: string): string {
    const image = images.get(path);
    if (!image) throw new ServiceError('NOT_FOUND', 'La imagen indicada no existe.');
    if (image.ownerId !== ownerId) throw new ServiceError('FORBIDDEN', 'La imagen pertenece a otro usuario.');
    return image.url;
  }

  return { storage, getOwnedImageUrl };
}
