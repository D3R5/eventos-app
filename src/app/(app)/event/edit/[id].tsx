import { router, useLocalSearchParams } from 'expo-router';
import { AccessibilityInfo } from 'react-native';

import { EventAttachments } from '@/features/events/event-attachments';
import { EventForm, toEventInput, valuesFromEvent, type EventFormValues } from '@/features/events/event-form';
import { cacheUpdatedEvent } from '@/features/events/event-cache';
import { useEvent } from '@/features/events/use-event';
import { useSession } from '@/features/session/session-provider';
import { resolvePhotoPath } from '@/lib/photo';
import { services } from '@/services';
import { StateView } from '@/ui/state-view';

export default function EditEventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const { event, status, error, reload } = useEvent(id);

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
  if (!event) {
    return (
      <StateView kind="empty" title="Este evento ya no existe" action={{ label: 'Volver', onPress: () => router.back() }} />
    );
  }
  // La interfaz no ofrece editar eventos ajenos; el servicio igual lo rechaza (FORBIDDEN).
  if (event.ownerId !== session?.user.id) {
    return (
      <StateView
        kind="error"
        icon="lock-closed-outline"
        title="Solo el organizador puede editar este evento"
        action={{ label: 'Volver', onPress: () => router.back() }}
      />
    );
  }

  const save = async (values: EventFormValues) => {
    const input = toEventInput(values);
    input.photoPath = await resolvePhotoPath(input.photoPath);
    const updated = await services.events.update(event.id, input);
    await cacheUpdatedEvent(session?.user.id ?? null, updated);
    AccessibilityInfo.announceForAccessibility('Cambios guardados.');
    router.back();
  };

  return (
    <EventForm
      key={event.id}
      initialValues={valuesFromEvent(event)}
      isNew={false}
      submitLabel="Guardar cambios"
      onSubmit={save}
      onCancel={() => router.back()}
      renderAttachments={(values, update) => (
        <EventAttachments values={values} update={update} existingPhotoUrl={event.photoUrl} />
      )}
    />
  );
}
