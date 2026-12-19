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
  const { event, setEvent, status, error, reload } = useEvent(id);
  const [busy, setBusy] = useState<'attend' | 'delete' | null>(null);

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

  const toggleAttendance = async () => {
    setBusy('attend');
    try {
      const updated = event.isAttending
        ? await services.events.cancelAttendance(event.id)
        : await services.events.attend(event.id);
      setEvent(updated);
      AccessibilityInfo.announceForAccessibility(
        updated.isAttending ? 'Te anotaste en el evento.' : 'Ya no asistirás al evento.',
      );
    } catch (caught) {
      Alert.alert('No pudimos actualizar tu asistencia', errorMessage(caught));
    } finally {
      setBusy(null);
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
    setBusy('delete');
    try {
      await services.events.delete(target.id);
      AccessibilityInfo.announceForAccessibility('Evento eliminado.');
      router.back();
    } catch (caught) {
      setBusy(null);
      Alert.alert('No pudimos eliminar el evento', errorMessage(caught));
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: event.category }} />
      <ScrollView contentContainerStyle={styles.content}>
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
          <InfoRow icon="location-outline" title={event.location} />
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
            loading={busy === 'attend'}
            disabled={busy !== null}
            accessibilityHint={event.isAttending ? 'Quita tu nombre de la lista de asistentes' : 'Te anota en el evento'}
          />
        )}

        <View style={styles.card}>
          <Text style={styles.sectionTitle} accessibilityLanguage={A11Y_LANGUAGE} accessibilityRole="header">
            Descripción
          </Text>
          <Text style={styles.description}>{event.description}</Text>
        </View>

        <Button label="Compartir" icon="share-social-outline" variant="secondary" onPress={share} disabled={busy !== null} />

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
                disabled={busy !== null}
              />
              <Button
                label="Eliminar"
                icon="trash-outline"
                variant="danger"
                style={styles.flex}
                onPress={confirmDelete}
                loading={busy === 'delete'}
                disabled={busy !== null}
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
