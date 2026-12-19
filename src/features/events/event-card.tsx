import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Event } from '@/contracts';
import { focusRing, useFocusRing } from '@/ui/focus';
import { colors, font, radius, shadow, spacing } from '@/ui/theme';

import { attendeesLabel, formatDuration, formatEventWhen, formatTime, isPastEvent, spokenDuration } from './format';
import { A11Y_LANGUAGE } from '@/ui/a11y';
import { Text } from '@/ui/text';

type EventCardProps = {
  event: Event;
  isOwner: boolean;
  onPress: (event: Event) => void;
};

type Status = 'owner' | 'attending' | 'past' | 'none';

// Color del borde izquierdo según el estado. Siempre va acompañado de una etiqueta
// de texto ("Tu evento", "Asistirás", "Finalizado"): el color no es la única pista (WCAG 1.4.1).
const accent: Record<Status, string> = {
  owner: colors.primary,
  attending: colors.success,
  past: colors.borderStrong,
  none: colors.border,
};

function EventCardBase({ event, isOwner, onPress }: EventCardProps) {
  const past = isPastEvent(event);
  const duration = formatDuration(event.startsAt, event.endsAt);
  const { focused, focusProps } = useFocusRing();
  const status: Status = past ? 'past' : isOwner ? 'owner' : event.isAttending ? 'attending' : 'none';

  const tags = [isOwner ? 'Tu evento' : null, event.isAttending ? 'Asistirás' : null, past ? 'Finalizado' : null].filter(
    (tag): tag is string => tag !== null,
  );

  // Un solo texto para el lector de pantalla, en orden de importancia.
  const spoken = [
    event.title,
    event.category,
    formatEventWhen(event.startsAt, event.endsAt),
    spokenDuration(event.startsAt, event.endsAt),
    event.location,
    attendeesLabel(event.attendeeCount),
    ...tags,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      {...focusProps}
      onPress={() => onPress(event)}
      accessibilityRole="button"
      accessibilityLanguage={A11Y_LANGUAGE}
      accessibilityLabel={spoken}
      accessibilityHint="Abre el detalle del evento"
      style={({ pressed }) => [
        styles.card,
        { borderLeftColor: accent[status] },
        pressed && styles.pressed,
        focused && focusRing,
      ]}
    >
      <View style={styles.timeBlock} accessible={false}>
        <Text style={[styles.time, past && styles.timePast]}>{formatTime(event.startsAt)}</Text>
        {duration && (
          <View style={styles.duration}>
            <Ionicons name="time-outline" size={13} color={colors.primary} />
            <Text style={styles.durationText}>{duration}</Text>
          </View>
        )}
      </View>

      <View style={styles.body} accessible={false}>
        <Text style={styles.category}>{event.category.toUpperCase()}</Text>
        <Text style={styles.title} numberOfLines={2}>
          {event.title}
        </Text>
        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={16} color={colors.textMuted} />
          <Text style={styles.meta} numberOfLines={1}>
            {event.location}
          </Text>
        </View>
        <View style={styles.footer}>
          <View style={styles.metaRow}>
            <Ionicons name="people-outline" size={16} color={colors.textMuted} />
            <Text style={styles.meta}>{attendeesLabel(event.attendeeCount)}</Text>
          </View>
          {isOwner && <Tag label="Tu evento" tone="primary" />}
          {event.isAttending && <Tag label="Asistirás" tone="success" />}
          {past && <Tag label="Finalizado" tone="muted" />}
        </View>
      </View>

      <Ionicons name="chevron-forward" size={20} color={colors.textMuted} style={styles.chevron} />
    </Pressable>
  );
}

function Tag({ label, tone }: { label: string; tone: 'primary' | 'success' | 'muted' }) {
  const palette = {
    primary: { backgroundColor: colors.primarySoft, color: colors.primary },
    success: { backgroundColor: colors.successSoft, color: colors.success },
    muted: { backgroundColor: colors.overlay, color: colors.textMuted },
  }[tone];
  return (
    <View style={[styles.tag, { backgroundColor: palette.backgroundColor }]}>
      <Text style={[styles.tagText, { color: palette.color }]}>{label}</Text>
    </View>
  );
}

export const EventCard = memo(EventCardBase);

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
    paddingLeft: spacing.md,
    borderRadius: radius.lg,
    borderLeftWidth: 5,
    backgroundColor: colors.surface,
    ...shadow,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
  timeBlock: {
    minWidth: 64,
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  time: {
    fontSize: font.title,
    fontWeight: '800',
    color: colors.text,
  },
  timePast: {
    color: colors.textMuted,
  },
  duration: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  durationText: {
    fontSize: font.caption - 1,
    fontWeight: '700',
    color: colors.primary,
  },
  body: {
    flex: 1,
    gap: spacing.xs,
  },
  category: {
    fontSize: font.caption,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: colors.primary,
  },
  title: {
    fontSize: font.bodyLarge + 1,
    fontWeight: '700',
    color: colors.text,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexShrink: 1,
  },
  meta: {
    flexShrink: 1,
    fontSize: font.body - 1,
    color: colors.textMuted,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  tag: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  tagText: {
    fontSize: font.caption,
    fontWeight: '700',
  },
  chevron: {
    alignSelf: 'center',
  },
});
