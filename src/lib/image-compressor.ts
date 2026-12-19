import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** Lado mayor máximo: suficiente para una tarjeta o detalle y mucho más liviano que una foto de cámara. */
export const MAX_IMAGE_DIMENSION = 1280;
/** Calidad JPEG razonable: reduce peso sin artefactos visibles. */
export const IMAGE_QUALITY = 0.7;

export type CompressedImage = {
  uri: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
};

/**
 * Redimensiona si hace falta y recomprime a JPEG antes de subir la imagen.
 * Usa la API contextual vigente de expo-image-manipulator (SDK 58).
 */
export async function compressEventImage(uri: string, width?: number, height?: number): Promise<CompressedImage> {
  let context = ImageManipulator.manipulate(uri);
  const w = width ?? 0;
  const h = height ?? 0;

  if (Math.max(w, h) > MAX_IMAGE_DIMENSION) {
    if (w > 0 && h > 0) {
      context = w >= h ? context.resize({ width: MAX_IMAGE_DIMENSION }) : context.resize({ height: MAX_IMAGE_DIMENSION });
    } else {
      // Sin dimensiones conocidas: resize con una sola medida conserva la proporción.
      context = context.resize({ width: MAX_IMAGE_DIMENSION });
    }
  }

  const rendered = await context.renderAsync();
  const result = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: IMAGE_QUALITY });

  return {
    uri: result.uri,
    mimeType: 'image/jpeg',
    width: result.width,
    height: result.height,
  };
}
