import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { focusRing, useFocusRing } from '@/ui/focus';
import { colors, font, minTouch, radius, spacing } from '@/ui/theme';

import { addDays, dayKey, formatSectionDay, formatWeekRange, formatWeekdayShort } from './format';
import { A11Y_LANGUAGE } from '@/ui/a11y';
import { Text } from '@/ui/text';

type WeekStripProps = {
  weekStart: Date;
  selectedDay: Date | null;
  daysWithEvents: Set<string>;
  onChangeWeek: (delta: -1 | 1) => void;
  /** Tocar el día elegido otra vez lo quita (null). */
  onSelectDay: (day: Date | null) => void;
};

/** Tira de 7 días para filtrar por fecha con un toque. */
export function WeekStrip({ weekStart, selectedDay, daysWithEvents, onChangeWeek, onSelectDay }: WeekStripProps) {
  const todayKey = dayKey(new Date());
  const selectedKey = selectedDay ? dayKey(selectedDay) : null;
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));

  return (
    <View style={styles.container}>
      <View style={styles.weekRow}>
        <ArrowButton icon="chevron-back" label="Semana anterior" onPress={() => onChangeWeek(-1)} />
        <View style={styles.weekLabelBox} accessible accessibilityRole="header" accessibilityLanguage={A11Y_LANGUAGE} accessibilityLabel={`Semana del ${formatWeekRange(weekStart)}`}>
          <Ionicons name="calendar-outline" size={18} color={colors.primary} />
          <Text style={styles.weekLabel}>{formatWeekRange(weekStart)}</Text>
        </View>
        <ArrowButton icon="chevron-forward" label="Semana siguiente" onPress={() => onChangeWeek(1)} />
      </View>

      <View style={styles.daysRow}>
        {days.map((day) => {
          const key = dayKey(day);
          return (
            <DayButton
              key={key}
              day={day}
              selected={key === selectedKey}
              today={key === todayKey}
              hasEvents={daysWithEvents.has(key)}
              onPress={() => onSelectDay(key === selectedKey ? null : day)}
            />
          );
        })}
      </View>
    </View>
  );
}

function DayButton({
  day,
  selected,
  today,
  hasEvents,
  onPress,
}: {
  day: Date;
  selected: boolean;
  today: boolean;
  hasEvents: boolean;
  onPress: () => void;
}) {
  const { focused, focusProps } = useFocusRing();
  const spoken = [today ? 'Hoy' : null, formatSectionDay(day), hasEvents ? 'hay eventos' : 'sin eventos']
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      {...focusProps}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLanguage={A11Y_LANGUAGE}
      accessibilityLabel={spoken}
      accessibilityState={{ selected }}
      accessibilityHint={selected ? 'Vuelve a mostrar los próximos eventos' : 'Muestra solo los eventos de este día'}
      style={({ pressed }) => [styles.day, pressed && !selected && styles.dayPressed, focused && focusRing]}
    >
      <Text style={[styles.weekday, today && styles.today]}>{today ? 'Hoy' : formatWeekdayShort(day)}</Text>
      <View style={[styles.number, selected && styles.numberSelected, today && !selected && styles.numberToday]}>
        <Text style={[styles.numberText, selected && styles.numberTextSelected]}>{day.getDate()}</Text>
      </View>
      {/* El punto indica que hay eventos; el lector de pantalla lo dice con palabras. */}
      <View style={[styles.dot, hasEvents && styles.dotVisible]} />
    </Pressable>
  );
}

function ArrowButton({ icon, label, onPress }: { icon: 'chevron-back' | 'chevron-forward'; label: string; onPress: () => void }) {
  const { focused, focusProps } = useFocusRing();
  return (
    <Pressable
      {...focusProps}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLanguage={A11Y_LANGUAGE}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.arrow, pressed && styles.dayPressed, focused && focusRing]}
    >
      <Ionicons name={icon} size={22} color={colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  weekLabelBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  weekLabel: {
    fontSize: font.bodyLarge,
    fontWeight: '700',
    color: colors.text,
  },
  arrow: {
    width: minTouch,
    height: minTouch,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  day: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    minHeight: minTouch,
  },
  dayPressed: {
    backgroundColor: colors.primarySoft,
  },
  weekday: {
    fontSize: font.caption,
    color: colors.textMuted,
    fontWeight: '600',
  },
  today: {
    color: colors.primary,
    fontWeight: '800',
  },
  number: {
    minWidth: 38,
    height: 38,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberSelected: {
    backgroundColor: colors.primary,
  },
  numberToday: {
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  numberText: {
    fontSize: font.bodyLarge,
    fontWeight: '700',
    color: colors.text,
  },
  numberTextSelected: {
    color: colors.onPrimary,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'transparent',
  },
  dotVisible: {
    backgroundColor: colors.primary,
  },
});
