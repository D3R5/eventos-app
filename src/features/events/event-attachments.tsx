import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useState } from 'react';
import { AccessibilityInfo, Image, StyleSheet, View } from 'react-native';

import { compressEventImage } from '@/lib/image-compressor';
import { isLocalImageUri } from '@/lib/photo';
import { A11Y_LANGUAGE } from '@/ui/a11y';
import { Button } from '@/ui/button';
import { Text } from '@/ui/text';
import { colors, font, radius, spacing } from '@/ui/theme';

import type { EventFormValues } from './event-form';

type EventAttachmentsProps = {
  values: EventFormValues;
  update: (patch: Partial<EventFormValues>) => void;
  /** URL de la foto ya guardada en el evento (solo en edición, para la vista previa). */
  existingPhotoUrl?: string | null;
};

type PhotoSource = 'camera' | 'library';

const LOCATION_TIMEOUT_MS = 15_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Tiempo de espera agotado.')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Periféricos del formulario de evento (criterio 3, Enderson):
 * - Cámara y galería con permisos, vista previa, compresión y opción de quitar.
 * - Ubicación (GPS) con permisos y manejo de errores, totalmente opcional.
 *
 * La foto comprimida queda como URI local en `values.photoPath`; la subida al
 * backend se hace al guardar el formulario (`resolvePhotoPath`), no aquí.
 */
export function EventAttachments({ values, update, existingPhotoUrl }: EventAttachmentsProps) {
  const [photoBusy, setPhotoBusy] = useState<PhotoSource | null>(null);
  const [locationBusy, setLocationBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);

  const previewUri = isLocalImageUri(values.photoPath)
    ? values.photoPath
    : values.photoPath
      ? (existingPhotoUrl ?? null)
      : null;
  const hasPhoto = values.photoPath !== null;
  const coordinates = values.coordinates;

  const applyPhoto = async (source: PhotoSource) => {
    if (photoBusy !== null) return;
    setPhotoError(null);
    setPhotoBusy(source);
    try {
      const permission =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        const message =
          source === 'camera'
            ? 'Sin permiso para usar la cámara. Actívalo en los ajustes del teléfono o elige una foto de la galería.'
            : 'Sin permiso para acceder a tus fotos. Actívalo en los ajustes del teléfono.';
        setPhotoError(message);
        AccessibilityInfo.announceForAccessibility(message);
        return;
      }

      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
      };
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);

      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) return;

      const compressed = await compressEventImage(asset.uri, asset.width, asset.height);
      update({ photoPath: compressed.uri });
      AccessibilityInfo.announceForAccessibility('Foto lista. Se subirá al guardar el evento.');
    } catch {
      const message = 'No pudimos preparar la imagen. Intenta con otra foto.';
      setPhotoError(message);
      AccessibilityInfo.announceForAccessibility(message);
    } finally {
      setPhotoBusy(null);
    }
  };

  const removePhoto = () => {
    setPhotoError(null);
    update({ photoPath: null });
    AccessibilityInfo.announceForAccessibility('Foto quitada.');
  };

  const applyLocation = async () => {
    if (locationBusy) return;
    setLocationError(null);
    setLocationBusy(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        const message = 'Sin permiso de ubicación. Puedes escribir el lugar a mano; la ubicación es opcional.';
        setLocationError(message);
        AccessibilityInfo.announceForAccessibility(message);
        return;
      }

      let position: Location.LocationObject | null = null;
      try {
        position = await withTimeout(
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          LOCATION_TIMEOUT_MS,
        );
      } catch {
        // Si el GPS tarda o falla, se intenta la última posición conocida.
        position = await Location.getLastKnownPositionAsync();
      }

      if (!position) {
        const message = 'No pudimos obtener tu ubicación. Inténtalo de nuevo o escribe el lugar a mano.';
        setLocationError(message);
        AccessibilityInfo.announceForAccessibility(message);
        return;
      }

      update({
        coordinates: {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        },
      });
      AccessibilityInfo.announceForAccessibility('Ubicación agregada.');
    } catch {
      const message = 'No pudimos obtener tu ubicación. Inténtalo de nuevo o escribe el lugar a mano.';
      setLocationError(message);
      AccessibilityInfo.announceForAccessibility(message);
    } finally {
      setLocationBusy(false);
    }
  };

  const removeLocation = () => {
    setLocationError(null);
    update({ coordinates: null });
    AccessibilityInfo.announceForAccessibility('Ubicación quitada.');
  };

  return (
    <View style={styles.container}>
      <View style={styles.block}>
        <Text style={styles.label}>Foto del evento</Text>
        {previewUri && (
          <Image
            source={{ uri: previewUri }}
            style={styles.preview}
            accessibilityRole="image"
            accessibilityLanguage={A11Y_LANGUAGE}
            accessibilityLabel="Vista previa de la foto del evento"
          />
        )}
        <View style={styles.row}>
          <Button
            label="Tomar foto"
            icon="camera-outline"
            variant="secondary"
            onPress={() => void applyPhoto('camera')}
            loading={photoBusy === 'camera'}
            disabled={photoBusy !== null}
            accessibilityLabel="Tomar foto del evento con la cámara"
            style={styles.flex}
          />
          <Button
            label="Galería"
            icon="images-outline"
            variant="secondary"
            onPress={() => void applyPhoto('library')}
            loading={photoBusy === 'library'}
            disabled={photoBusy !== null}
            accessibilityLabel="Elegir foto del evento desde la galería"
            style={styles.flex}
          />
        </View>
        {hasPhoto && (
          <Button
            label="Quitar foto"
            icon="trash-outline"
            variant="danger"
            onPress={removePhoto}
            disabled={photoBusy !== null}
          />
        )}
        {photoError && (
          <Text style={styles.error} accessibilityLanguage={A11Y_LANGUAGE} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {photoError}
          </Text>
        )}
        <Text style={styles.hint}>Opcional. La imagen se optimiza antes de subirla.</Text>
      </View>

      <View style={styles.divider} />

      <View style={styles.block}>
        <Text style={styles.label}>Ubicación del evento</Text>
        {coordinates && (
          <Text
            style={styles.coords}
            accessibilityLanguage={A11Y_LANGUAGE}
            accessibilityLabel={`Ubicación registrada: latitud ${coordinates.latitude.toFixed(5)}, longitud ${coordinates.longitude.toFixed(5)}`}
          >
            {`Latitud ${coordinates.latitude.toFixed(5)}, longitud ${coordinates.longitude.toFixed(5)}`}
          </Text>
        )}
        <Button
          label={coordinates ? 'Actualizar ubicación' : 'Usar mi ubicación'}
          icon="location-outline"
          variant="secondary"
          onPress={() => void applyLocation()}
          loading={locationBusy}
          disabled={locationBusy}
          accessibilityHint="Obtiene tu ubicación actual con el GPS del teléfono"
        />
        {coordinates && (
          <Button
            label="Quitar ubicación"
            icon="close-circle-outline"
            variant="ghost"
            onPress={removeLocation}
            disabled={locationBusy}
          />
        )}
        {!coordinates && <Text style={styles.hint}>Opcional. Se guarda como latitud y longitud del evento.</Text>}
        {locationError && (
          <Text style={styles.error} accessibilityLanguage={A11Y_LANGUAGE} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {locationError}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
  },
  block: {
    gap: spacing.sm,
  },
  label: {
    fontSize: font.body,
    fontWeight: '600',
    color: colors.text,
  },
  preview: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  hint: {
    fontSize: font.caption,
    color: colors.textMuted,
  },
  coords: {
    fontSize: font.body,
    fontWeight: '600',
    color: colors.text,
  },
  error: {
    fontSize: font.caption,
    fontWeight: '600',
    color: colors.danger,
  },
});
