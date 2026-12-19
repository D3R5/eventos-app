import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ALL_CATEGORIES, categoryFilterOptions } from '@/features/events/categories';
import { CreateEventButton } from '@/features/events/create-button';
import { EventList } from '@/features/events/event-list';
import { addDays, dayKey, formatSectionDay, startOfDay, startOfWeek } from '@/features/events/format';
import { SummaryCard } from '@/features/events/summary-card';
import { useEventList, type EventListQuery } from '@/features/events/use-event-list';
import { useEventsOverview } from '@/features/events/use-events-overview';
import { WeekStrip } from '@/features/events/week-strip';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { services } from '@/services';
import { ChipGroup, type ChipOption } from '@/ui/chip-group';
import { focusRing, useFocusRing } from '@/ui/focus';
import { colors, font, minTouch, radius, spacing } from '@/ui/theme';
import { A11Y_LANGUAGE } from '@/ui/a11y';

type When = 'upcoming' | 'all' | 'past';

const whenOptions: ChipOption<When>[] = [
  { value: 'upcoming', label: 'Próximos' },
  { value: 'all', label: 'Todos' },
  { value: 'past', label: 'Pasados' },
];

const listAll = (filters: Parameters<typeof services.events.list>[0]) => services.events.list(filters);

export default function EventsScreen() {
  const [search, setSearch] = useState('');
  const [when, setWhen] = useState<When>('upcoming');
  const [category, setCategory] = useState<string>(ALL_CATEGORIES);
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const debouncedSearch = useDebouncedValue(search.trim());
  const [searchFocused, setSearchFocused] = useState(false);
  const clearFocus = useFocusRing();

  const overview = useEventsOverview(weekStart);
  const isCurrentWeek = dayKey(weekStart) === dayKey(startOfWeek(new Date()));

  const query = useMemo<EventListQuery>(() => {
    const base = {
      search: debouncedSearch || undefined,
      category: category === ALL_CATEGORIES ? undefined : category,
    };
    // Un día elegido en la tira tiene prioridad sobre Próximos/Todos/Pasados.
    if (selectedDay) {
      const from = startOfDay(selectedDay);
      return { ...base, startsFrom: from.toISOString(), startsBefore: addDays(from, 1).toISOString() };
    }
    const now = new Date().toISOString();
    return {
      ...base,
      startsFrom: when === 'upcoming' ? now : undefined,
      startsBefore: when === 'past' ? now : undefined,
    };
  }, [debouncedSearch, category, when, selectedDay]);

  const state = useEventList(listAll, query, 'all');
  const filtering = Boolean(debouncedSearch) || category !== ALL_CATEGORIES || when !== 'upcoming' || selectedDay !== null;

  const clearFilters = () => {
    setSearch('');
    setCategory(ALL_CATEGORIES);
    setWhen('upcoming');
    setSelectedDay(null);
  };

  const changeWeek = (delta: -1 | 1) => {
    setWeekStart((current) => addDays(current, delta * 7));
    setSelectedDay(null);
  };

  const chooseWhen = (value: When) => {
    setWhen(value);
    setSelectedDay(null);
  };

  return (
    <View style={styles.screen}>
      <EventList
        state={state}
        header={
          <View style={styles.filters}>
            <SummaryCard
              items={[
                { label: isCurrentWeek ? 'Esta semana' : 'En la semana', value: overview.weekCount },
                { label: 'Asistirás', value: overview.attendingCount },
                { label: 'Organizas', value: overview.createdCount },
              ]}
            />
            <WeekStrip
              weekStart={weekStart}
              selectedDay={selectedDay}
              daysWithEvents={overview.daysWithEvents}
              onChangeWeek={changeWeek}
              onSelectDay={setSelectedDay}
            />
            <View style={[styles.search, searchFocused && styles.searchFocused]} accessibilityRole="search">
              <Ionicons name="search" size={20} color={colors.textMuted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Buscar por nombre, lugar o descripción"
                placeholderTextColor={colors.textMuted}
                accessibilityLanguage={A11Y_LANGUAGE}
                accessibilityLabel="Buscar eventos"
                returnKeyType="search"
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                autoCorrect={false}
                style={styles.searchInput}
              />
              {search.length > 0 && (
                <Pressable
                  {...clearFocus.focusProps}
                  onPress={() => setSearch('')}
                  accessibilityRole="button"
                  accessibilityLanguage={A11Y_LANGUAGE}
                  accessibilityLabel="Borrar búsqueda"
                  style={[styles.clear, clearFocus.focused && focusRing]}
                >
                  <Ionicons name="close-circle" size={20} color={colors.textMuted} />
                </Pressable>
              )}
            </View>
            {/* Con un día elegido no queda marcada ninguna opción de fecha. */}
            <ChipGroup label="Fecha" options={whenOptions} value={selectedDay ? null : when} onChange={chooseWhen} />
            <ChipGroup label="Categoría" options={categoryFilterOptions} value={category} onChange={setCategory} />
          </View>
        }
        empty={
          selectedDay
            ? {
                title: `No hay eventos el ${formatSectionDay(selectedDay).toLowerCase()}`,
                message: 'Elige otro día o vuelve a ver los próximos.',
                action: { label: 'Ver próximos eventos', onPress: clearFilters },
              }
            : filtering
              ? {
                  title: 'No encontramos eventos',
                  message: 'Prueba con otra búsqueda o quita los filtros.',
                  action: { label: 'Quitar filtros', onPress: clearFilters },
                }
              : {
                  title: 'Todavía no hay eventos próximos',
                  message: 'Sé el primero en organizar uno.',
                }
        }
      />
      <CreateEventButton />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  filters: {
    gap: spacing.md,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: minTouch,
    paddingLeft: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  searchFocused: {
    borderWidth: 2.5,
    borderColor: colors.primary,
  },
  searchInput: {
    flex: 1,
    minHeight: minTouch,
    fontSize: font.bodyLarge,
    color: colors.text,
  },
  clear: {
    borderRadius: radius.md,
    width: minTouch,
    height: minTouch,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
