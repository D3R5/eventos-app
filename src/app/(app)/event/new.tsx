import { router } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import { EventAttachments } from '@/features/events/event-attachments';
import { EventForm, emptyEventValues, toEventInput, type EventFormValues } from '@/features/events/event-form';
import { cacheCreatedEvent } from '@/features/events/event-cache';
import { useSession } from '@/features/session/session-provider';
import { resolvePhotoPath } from '@/lib/photo';
import { services } from '@/services';

export default function NewEventScreen() {
  const { session } = useSession();
  const [initialValues] = useState(emptyEventValues);

  const create = async (values: EventFormValues) => {
    const input = toEventInput(values);
    input.photoPath = await resolvePhotoPath(input.photoPath);
    const created = await services.events.create(input);
    await cacheCreatedEvent(session?.user.id ?? null, created);
    AccessibilityInfo.announceForAccessibility('Evento creado.');
    // Reemplaza el formulario por el detalle: "atrás" vuelve a la lista, no al formulario.
    router.replace({ pathname: '/event/[id]', params: { id: created.id } });
  };

  return (
    <EventForm
      initialValues={initialValues}
      isNew
      submitLabel="Publicar evento"
      onSubmit={create}
      onCancel={() => router.back()}
      renderAttachments={(values, update) => <EventAttachments values={values} update={update} />}
    />
  );
}
