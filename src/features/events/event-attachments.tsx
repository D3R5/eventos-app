import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useState } from 'react';
import { AccessibilityInfo, Image, Platform, StyleSheet, View } from 'react-native';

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
type LocationAction = 'search' | 'gps';

const LOCATION_TIMEOUT_MS = 15_000;

/** Dirección legible de unas coordenadas, con el servicio de mapas del teléfono. */
async function describeCoordinates(latitude: number, longitude: number): Promise<string | null> {
  try {
    const [place] = await withTimeout(Location.reverseGeocodeAsync({ latitude, longitude }), LOCATION_TIMEOUT_MS);
    if (!place) return null;
    if (place.formattedAddress) return place.formattedAddress;
    const street = [place.street, place.streetNumber].filter(Boolean).join(' ');
    const parts = [place.name !== street ? place.name : null, street || null, place.city].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : null;
  } catch {
    return null;
  }
}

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
  const [locationBusy, setLocationBusy] = useState<LocationAction | null>(null);
  // Dirección encontrada y texto de «Lugar» con el que se ubicó, para avisar si después cambia.
  const [foundAddress, setFoundAddress] = useState<string | null>(null);
  const [locatedFor, setLocatedFor] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);

  const previewUri = isLocalImageUri(values.photoPath)
    ? values.photoPath
    : values.photoPath
      ? (existingPhotoUrl ?? null)
      : null;
  const hasPhoto = values.photoPath !== null;
  const coordinates = values.coordinates;
  const stale = coordinates !== null && locatedFor !== null && values.location.trim() !== locatedFor;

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

  const showLocationError = (message: string) => {
    setLocationError(message);
    AccessibilityInfo.announceForAccessibility(message);
  };

  /**
   * Busca en el mapa el lugar escrito en «Lugar» (geocodificación del sistema:
   * Apple Maps en iOS, Google en Android). No necesita clave ni cuenta.
   */
  const locatePlace = async () => {
    if (locationBusy) return;
    const query = values.location.trim();
    setLocationError(null);
    if (!query) {
      showLocationError('Escribe primero el lugar, por ejemplo «Teatro Municipal, Santiago».');
      return;
    }
    setLocationBusy('search');
    try {
      // En Android, la geocodificación del sistema exige el permiso de ubicación.
      if (Platform.OS === 'android') {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (!permission.granted) {
          showLocationError('Sin permiso de ubicación. Puedes escribir el lugar a mano; la ubicación es opcional.');
          return;
        }
      }
      const [result] = await withTimeout(Location.geocodeAsync(query), LOCATION_TIMEOUT_MS);
      if (!result) {
        showLocationError(`No encontramos «${query}» en el mapa. Prueba agregando la ciudad o la dirección.`);
        return;
      }
      const address = await describeCoordinates(result.latitude, result.longitude);
      update({ coordinates: { latitude: result.latitude, longitude: result.longitude } });
      setFoundAddress(address);
      setLocatedFor(query);
      AccessibilityInfo.announceForAccessibility(
        address ? `Lugar encontrado: ${address}. Revisa que sea el correcto.` : 'Lugar encontrado en el mapa.',
      );
    } catch {
      showLocationError('No pudimos buscar el lugar. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setLocationBusy(null);
    }
  };

  /** Usa la posición actual del teléfono: sirve cuando se crea el evento estando en el lugar. */
  const applyLocation = async () => {
    if (locationBusy) return;
    setLocationError(null);
    setLocationBusy('gps');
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

      const { latitude, longitude } = position.coords;
      const address = await describeCoordinates(latitude, longitude);
      // Si «Lugar» está vacío, se completa con la dirección encontrada.
      const location = values.location.trim() || address || '';
      update(location !== values.location ? { coordinates: { latitude, longitude }, location } : { coordinates: { latitude, longitude } });
      setFoundAddress(address);
      setLocatedFor(location.trim());
      AccessibilityInfo.announceForAccessibility(address ? `Ubicación agregada: ${address}.` : 'Ubicación agregada.');
    } catch {
      const message = 'No pudimos obtener tu ubicación. Inténtalo de nuevo o escribe el lugar a mano.';
      setLocationError(message);
      AccessibilityInfo.announceForAccessibility(message);
    } finally {
      setLocationBusy(null);
    }
  };

  const removeLocation = () => {
    setLocationError(null);
    setFoundAddress(null);
    setLocatedFor(null);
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
        <Text style={styles.label}>Ubicación en el mapa</Text>
        {coordinates && foundAddress && (
          <Text style={styles.address} accessibilityLanguage={A11Y_LANGUAGE}>
            {foundAddress}
          </Text>
        )}
        {coordinates && (
          <Text
            style={foundAddress ? styles.hint : styles.coords}
            accessibilityLanguage={A11Y_LANGUAGE}
            accessibilityLabel={`Ubicación registrada: latitud ${coordinates.latitude.toFixed(5)}, longitud ${coordinates.longitude.toFixed(5)}`}
          >
            {`Latitud ${coordinates.latitude.toFixed(5)}, longitud ${coordinates.longitude.toFixed(5)}`}
          </Text>
        )}
        {stale && (
          <Text style={styles.warning} accessibilityLanguage={A11Y_LANGUAGE} accessibilityRole="alert" accessibilityLiveRegion="polite">
            Cambiaste el lugar: vuelve a buscarlo para actualizar el mapa.
          </Text>
        )}
        <Button
          label="Buscar el lugar en el mapa"
          icon="search-outline"
          variant="secondary"
          onPress={() => void locatePlace()}
          loading={locationBusy === 'search'}
          disabled={locationBusy !== null}
          accessibilityHint="Busca en el mapa la dirección escrita en el campo Lugar"
        />
        <Button
          label="Usar mi ubicación"
          icon="locate-outline"
          variant="ghost"
          onPress={() => void applyLocation()}
          loading={locationBusy === 'gps'}
          disabled={locationBusy !== null}
          accessibilityHint="Usa tu posición actual con el GPS; sirve si ya estás en el lugar del evento"
        />
        {coordinates && (
          <Button
            label="Quitar ubicación"
            icon="close-circle-outline"
            variant="ghost"
            onPress={removeLocation}
            disabled={locationBusy !== null}
          />
        )}
        {!coordinates && (
          <Text style={styles.hint}>
            Opcional. Busca la dirección escrita en «Lugar», o usa tu ubicación si ya estás ahí.
          </Text>
        )}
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
  address: {
    fontSize: font.body,
    fontWeight: '600',
    color: colors.text,
  },
  warning: {
    fontSize: font.caption,
    fontWeight: '600',
    color: colors.text,
    backgroundColor: colors.primarySoft,
    padding: spacing.sm,
    borderRadius: radius.sm,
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
