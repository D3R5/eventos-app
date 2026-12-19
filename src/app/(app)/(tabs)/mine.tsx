import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { EventFilters } from '@/contracts';
import { CreateEventButton } from '@/features/events/create-button';
import { EventList } from '@/features/events/event-list';
import { useEventList } from '@/features/events/use-event-list';
import { services } from '@/services';
import { ChipGroup, type ChipOption } from '@/ui/chip-group';

type Scope = 'created' | 'attending';

const scopeOptions: ChipOption<Scope>[] = [
  { value: 'created', label: 'Creados por mí' },
  { value: 'attending', label: 'Asistiré' },
];

const loaders: Record<Scope, (filters: EventFilters) => ReturnType<typeof services.events.list>> = {
  created: (filters) => services.events.listCreatedByMe(filters),
  attending: (filters) => services.events.listAttending(filters),
};

const NO_FILTERS = {};

export default function MyEventsScreen() {
  const [scope, setScope] = useState<Scope>('created');
  const state = useEventList(loaders[scope], NO_FILTERS, scope);

  return (
    <View style={styles.screen}>
      <EventList
        state={state}
        header={<ChipGroup label="Mostrar" options={scopeOptions} value={scope} onChange={setScope} />}
        empty={
          scope === 'created'
            ? {
                title: 'Aún no creas eventos',
                message: 'Los eventos que organices aparecerán aquí.',
                action: { label: 'Crear mi primer evento', onPress: () => router.push('/event/new') },
              }
            : {
                title: 'No te has anotado en eventos',
                message: 'Busca uno que te interese y toca «Asistiré».',
                action: { label: 'Explorar eventos', onPress: () => router.navigate('/') },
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
});
