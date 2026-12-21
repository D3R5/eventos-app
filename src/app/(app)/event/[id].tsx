import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, Alert, Image, ScrollView, Share, StyleSheet, View } from 'react-native';

import type { Event } from '@/contracts';
import {
  attendeesLabel,
  formatLongDay,
  formatTimeRange,
  isPastEvent,
  shareMessage,
} from '@/features/events/format';
import { addEventToCalendar, openEventInMaps } from '@/features/events/device-actions';
import { removeEventFromCaches } from '@/features/events/event-cache';
import { useAttendance } from '@/features/events/use-attendance';
import { useEvent } from '@/features/events/use-event';
import { useSession } from '@/features/session/session-provider';
import { errorMessage } from '@/lib/errors';
import { services } from '@/services';
import { Button, type IconName } from '@/ui/button';
import { StateView } from '@/ui/state-view';
import { colors, font, radius, spacing } from '@/ui/theme';
import { A11Y_LANGUAGE } from '@/ui/a11y';
import { Text } from '@/ui/text';

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const { event, setEvent, status, error, fromCache, reload } = useEvent(id);
  const [deleting, setDeleting] = useState(false);
  // Actualización optimista: el hook cambia el estado al instante y revierte si falla.
  const { toggle: toggleAttendance, busy: attendanceBusy } = useAttendance({
    event,
    setEvent,
    onError: (message) => Alert.alert('No pudimos actualizar tu asistencia', message),
  });

  if (status === 'loading') return <StateView kind="loading" message="Cargando evento…" />;
  if (status === 'error') {
    return (
      <StateView
        kind="error"
        title="No pudimos cargar el evento"
        message={error ?? undefined}
        action={{ label: 'Reintentar', onPress: () => void reload() }}
      />
    );
  }
  if (status === 'not-found' || !event) {
    return (
      <StateView
        kind="empty"
        icon="help-circle-outline"
        title="Este evento ya no existe"
        message="Puede que su organizador lo haya eliminado."
        action={{ label: 'Volver', onPress: () => router.back() }}
      />
    );
  }

  const isOwner = event.ownerId === session?.user.id;
  const past = isPastEvent(event);
  const busy = attendanceBusy || deleting;

  const openMaps = async () => {
    try {
      await openEventInMaps(event);
    } catch {
      Alert.alert('No pudimos abrir el mapa', 'Revisa que tengas una app de mapas instalada.');
    }
  };

  const addToCalendar = async () => {
    try {
      const result = await addEventToCalendar(event);
      if (result === 'saved') AccessibilityInfo.announceForAccessibility('Evento agregado a tu calendario.');
    } catch {
      Alert.alert(
        'No pudimos abrir el calendario',
        'Revisa que la app tenga permiso para usar el calendario en los ajustes del teléfono.',
      );
    }
  };

  const share = async () => {
    try {
      await Share.share({ title: event.title, message: shareMessage(event) });
    } catch {
      Alert.alert('No pudimos abrir el menú para compartir');
    }
  };

  const confirmDelete = () => {
    Alert.alert('Eliminar evento', `¿Seguro que quieres eliminar «${event.title}»? Esta acción no se puede deshacer.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => void remove(event) },
    ]);
  };

  const remove = async (target: Event) => {
    setDeleting(true);
    try {
      await services.events.delete(target.id);
      await removeEventFromCaches(session?.user.id ?? null, target.id);
      AccessibilityInfo.announceForAccessibility('Evento eliminado.');
      router.back();
    } catch (caught) {
      setDeleting(false);
      Alert.alert('No pudimos eliminar el evento', errorMessage(caught));
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: event.category }} />
      <ScrollView contentContainerStyle={styles.content}>
        {(fromCache || error) && (
          <View
            style={styles.cacheBanner}
            accessibilityLanguage={A11Y_LANGUAGE}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            <Text style={styles.cacheBannerText}>
              {fromCache
                ? 'Mostrando datos guardados. Se actualizará al recuperar la conexión.'
                : `No pudimos actualizar el evento. ${error ?? ''}`}
            </Text>
          </View>
        )}
        {event.photoUrl && (
          <Image
            source={{ uri: event.photoUrl }}
            style={styles.photo}
            accessibilityRole="image"
            accessibilityLanguage={A11Y_LANGUAGE}
            accessibilityLabel={`Foto del evento ${event.title}`}
          />
        )}

        <View style={styles.titleBlock}>
          <View style={styles.tags}>
            <Text style={styles.category}>{event.category.toUpperCase()}</Text>
            {past && <Text style={styles.pastTag}>FINALIZADO</Text>}
          </View>
          <Text style={styles.title} accessibilityLanguage={A11Y_LANGUAGE} accessibilityRole="header">
            {event.title}
          </Text>
        </View>

        <View style={styles.card}>
          <InfoRow icon="calendar-outline" title={formatLongDay(event.startsAt)} detail={formatTimeRange(event.startsAt, event.endsAt)} />
          <View style={styles.divider} />
          <InfoRow
            icon="location-outline"
            title={event.location}
            detail={event.coordinates ? 'Ubicación guardada con GPS' : undefined}
          />
          {event.coordinates && (
            <Button
              label="Ver en el mapa"
              icon="map-outline"
              variant="ghost"
              onPress={() => void openMaps()}
              accessibilityHint="Abre la app de mapas en la ubicación del evento"
            />
          )}
          <View style={styles.divider} />
          <InfoRow
            icon="people-outline"
            title={attendeesLabel(event.attendeeCount)}
            detail={event.isAttending ? 'Tú estás anotado' : undefined}
          />
        </View>

        {/* La acción principal va primero y destacada: anotarse o cancelar. */}
        {!past && (
          <Button
            label={event.isAttending ? 'Cancelar asistencia' : 'Asistiré'}
            icon={event.isAttending ? 'close-circle-outline' : 'checkmark-circle-outline'}
            variant={event.isAttending ? 'secondary' : 'primary'}
            onPress={toggleAttendance}
            loading={attendanceBusy}
            disabled={busy}
            accessibilityHint={event.isAttending ? 'Quita tu nombre de la lista de asistentes' : 'Te anota en el evento'}
          />
        )}

        <View style={styles.card}>
          <Text style={styles.sectionTitle} accessibilityLanguage={A11Y_LANGUAGE} accessibilityRole="header">
            Descripción
          </Text>
          <Text style={styles.description}>{event.description}</Text>
        </View>

        <View style={styles.row}>
          <Button
            label="Compartir"
            icon="share-social-outline"
            variant="secondary"
            style={styles.flex}
            onPress={share}
            disabled={busy}
          />
          {!past && (
            <Button
              label="Calendario"
              icon="calendar-outline"
              variant="secondary"
              style={styles.flex}
              onPress={() => void addToCalendar()}
              disabled={busy}
              accessibilityLabel="Agregar a mi calendario"
              accessibilityHint="Abre el calendario del teléfono con los datos del evento"
            />
          )}
        </View>

        {isOwner && (
          <View style={styles.ownerActions}>
            <Text style={styles.sectionTitle} accessibilityLanguage={A11Y_LANGUAGE} accessibilityRole="header">
              Organizas este evento
            </Text>
            <View style={styles.row}>
              <Button
                label="Editar"
                icon="create-outline"
                variant="secondary"
                style={styles.flex}
                onPress={() => router.push({ pathname: '/event/edit/[id]', params: { id: event.id } })}
                disabled={busy}
              />
              <Button
                label="Eliminar"
                icon="trash-outline"
                variant="danger"
                style={styles.flex}
                onPress={confirmDelete}
                loading={deleting}
                disabled={busy}
              />
            </View>
          </View>
        )}
      </ScrollView>
    </>
  );
}

function InfoRow({ icon, title, detail }: { icon: IconName; title: string; detail?: string }) {
  return (
    <View style={styles.infoRow} accessible accessibilityLanguage={A11Y_LANGUAGE} accessibilityLabel={detail ? `${title}, ${detail}` : title}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={22} color={colors.primary} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.infoTitle}>{title}</Text>
        {detail && <Text style={styles.infoDetail}>{detail}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxl * 2,
  },
  cacheBanner: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  cacheBannerText: {
    fontSize: font.body,
    color: colors.text,
  },
  photo: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
  },
  titleBlock: {
    gap: spacing.xs,
  },
  tags: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  category: {
    fontSize: font.caption,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: colors.primary,
  },
  pastTag: {
    fontSize: font.caption,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: colors.textMuted,
  },
  title: {
    fontSize: font.display,
    fontWeight: '800',
    color: colors.text,
    lineHeight: 38,
  },
  card: {
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  infoIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoTitle: {
    fontSize: font.bodyLarge,
    fontWeight: '600',
    color: colors.text,
  },
  infoDetail: {
    fontSize: font.body,
    color: colors.textMuted,
  },
  sectionTitle: {
    fontSize: font.title,
    fontWeight: '700',
    color: colors.text,
  },
  description: {
    fontSize: font.bodyLarge,
    lineHeight: 25,
    color: colors.text,
  },
  ownerActions: {
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  flex: {
    flex: 1,
  },
});
