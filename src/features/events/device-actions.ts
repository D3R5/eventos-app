import * as Calendar from 'expo-calendar/legacy';
import { Linking, Platform } from 'react-native';

import type { Event } from '@/contracts';

/**
 * Abre la app de mapas del teléfono en las coordenadas que se guardaron con el GPS.
 * iOS abre Apple Maps; Android, la app de mapas predeterminada. Si ninguna responde,
 * se usa Google Maps en el navegador.
 */
export async function openEventInMaps(event: Pick<Event, 'title' | 'coordinates'>): Promise<void> {
  if (!event.coordinates) return;
  const { latitude, longitude } = event.coordinates;
  const label = encodeURIComponent(event.title);
  const native = Platform.select({
    ios: `http://maps.apple.com/?ll=${latitude},${longitude}&q=${label}`,
    default: `geo:${latitude},${longitude}?q=${latitude},${longitude}(${label})`,
  });
  try {
    await Linking.openURL(native);
  } catch {
    await Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`);
  }
}

export type CalendarResult = 'saved' | 'canceled';

/**
 * Abre el formulario de calendario del sistema con los datos del evento ya completos.
 * El usuario confirma o cancela ahí mismo; la app no escribe en el calendario por su cuenta.
 * Se usa la API clásica (`expo-calendar/legacy`) porque la nueva todavía no funciona en Expo Go.
 */
export async function addEventToCalendar(
  event: Pick<Event, 'title' | 'description' | 'location' | 'startsAt' | 'endsAt'>,
): Promise<CalendarResult> {
  const startDate = new Date(event.startsAt);
  // Sin hora de término, se propone una duración de una hora.
  const endDate = event.endsAt ? new Date(event.endsAt) : new Date(startDate.getTime() + 60 * 60 * 1000);
  const details = { title: event.title, notes: event.description, location: event.location, startDate, endDate };

  try {
    const result = await Calendar.createEventInCalendarAsync(details);
    return result.action === 'saved' || result.action === 'done' ? 'saved' : 'canceled';
  } catch (error) {
    // Algunas versiones de iOS piden permiso de calendario antes de mostrar el formulario.
    const permission = await Calendar.requestCalendarPermissionsAsync();
    if (!permission.granted) throw error;
    const result = await Calendar.createEventInCalendarAsync(details);
    return result.action === 'saved' || result.action === 'done' ? 'saved' : 'canceled';
  }
}
