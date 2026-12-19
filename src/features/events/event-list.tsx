import { router } from 'expo-router';
import { useCallback, useMemo, type ReactElement } from 'react';
import { ActivityIndicator, RefreshControl, SectionList, StyleSheet, View } from 'react-native';

import type { Event } from '@/contracts';
import { useSession } from '@/features/session/session-provider';
import { Button } from '@/ui/button';
import { StateView } from '@/ui/state-view';
import { colors, font, radius, spacing } from '@/ui/theme';

import { EventCard } from './event-card';
import { dayKey, formatSectionDay } from './format';
import type { EventListState } from './use-event-list';
import { A11Y_LANGUAGE } from '@/ui/a11y';
import { Text } from '@/ui/text';

type EventListProps = {
  state: EventListState;
  header?: ReactElement;
  empty: { title: string; message?: string; action?: { label: string; onPress: () => void } };
};

type DaySection = { key: string; title: string; data: Event[] };

/** Agrupa los eventos (ya ordenados por inicio) en un bloque por día. */
function groupByDay(events: Event[]): DaySection[] {
  const sections: DaySection[] = [];
  for (const event of events) {
    const start = new Date(event.startsAt);
    const key = dayKey(start);
    const last = sections[sections.length - 1];
    if (last?.key === key) last.data.push(event);
    else sections.push({ key, title: formatSectionDay(start), data: [event] });
  }
  return sections;
}

export function EventList({ state, header, empty }: EventListProps) {
  const { session } = useSession();
  const userId = session?.user.id;

  const sections = useMemo(() => (state.status === 'ready' ? groupByDay(state.items) : []), [state.items, state.status]);

  const openEvent = useCallback((event: Event) => {
    router.push({ pathname: '/event/[id]', params: { id: event.id } });
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: Event }) => <EventCard event={item} isOwner={item.ownerId === userId} onPress={openEvent} />,
    [openEvent, userId],
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: DaySection }) => {
      // El último día puede estar incompleto si quedan páginas por cargar: ahí no se muestra la cantidad.
      const isLast = section.key === sections[sections.length - 1]?.key;
      const complete = !isLast || !state.hasNextPage;
      const count = section.data.length === 1 ? '1 evento' : `${section.data.length} eventos`;
      return (
        <View style={styles.sectionHeader} accessible accessibilityRole="header" accessibilityLanguage={A11Y_LANGUAGE} accessibilityLabel={complete ? `${section.title}, ${count}` : section.title}>
          <Text style={styles.sectionTitle}>{section.title.toUpperCase()}</Text>
          {complete && <Text style={styles.sectionCount}>{count}</Text>}
        </View>
      );
    },
    [sections, state.hasNextPage],
  );

  const body = (() => {
    if (state.status === 'loading') return <StateView kind="loading" message="Cargando eventos…" />;
    if (state.status === 'error') {
      return (
        <StateView
          kind="error"
          title="No pudimos cargar los eventos"
          message={state.error ?? undefined}
          action={{ label: 'Reintentar', onPress: state.retry }}
        />
      );
    }
    return <StateView kind="empty" title={empty.title} message={empty.message} action={empty.action} />;
  })();

  return (
    <SectionList
      sections={sections}
      keyExtractor={(event) => event.id}
      renderItem={renderItem}
      renderSectionHeader={renderSectionHeader}
      stickySectionHeadersEnabled={false}
      contentContainerStyle={styles.content}
      ItemSeparatorComponent={Separator}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      ListHeaderComponent={
        <View style={styles.header}>
          {header}
          {state.status === 'ready' && state.items.length > 0 && (
            <Text style={styles.count} accessibilityLiveRegion="polite">
              {state.total === 1 ? '1 evento encontrado' : `${state.total} eventos encontrados`}
            </Text>
          )}
          {state.status === 'ready' && state.fromCache && (
            <View
              style={styles.cacheBanner}
              accessibilityLanguage={A11Y_LANGUAGE}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              <Text style={styles.cacheBannerText}>
                Mostrando datos guardados. Se actualizará al recuperar la conexión.
              </Text>
            </View>
          )}
          {state.status === 'ready' && state.error && (
            <View style={styles.banner} accessibilityLanguage={A11Y_LANGUAGE} accessibilityRole="alert">
              <Text style={styles.bannerText}>{state.error}</Text>
            </View>
          )}
        </View>
      }
      ListEmptyComponent={body}
      ListFooterComponent={
        state.loadingMore ? (
          <ActivityIndicator style={styles.footer} color={colors.primary} accessibilityLanguage={A11Y_LANGUAGE} accessibilityLabel="Cargando más eventos" />
        ) : state.hasNextPage && state.status === 'ready' ? (
          // Botón visible además del scroll infinito: los lectores de pantalla no siempre lo disparan.
          <Button label="Cargar más eventos" variant="ghost" onPress={state.loadMore} style={styles.footer} />
        ) : undefined
      }
      onEndReached={state.loadMore}
      onEndReachedThreshold={0.4}
      refreshControl={
        <RefreshControl
          refreshing={state.refreshing}
          onRefresh={state.refresh}
          colors={[colors.primary]}
          tintColor={colors.primary}
        />
      }
    />
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    paddingBottom: 120,
    flexGrow: 1,
  },
  header: {
    gap: spacing.md,
  },
  count: {
    fontSize: font.caption,
    fontWeight: '600',
    color: colors.textMuted,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  sectionTitle: {
    fontSize: font.caption,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: colors.textMuted,
  },
  sectionCount: {
    fontSize: font.caption,
    color: colors.textMuted,
  },
  banner: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
  },
  bannerText: {
    color: colors.danger,
    fontSize: font.body,
  },
  cacheBanner: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  cacheBannerText: {
    color: colors.text,
    fontSize: font.body,
  },
  separator: {
    height: spacing.md,
  },
  footer: {
    marginTop: spacing.lg,
  },
});
