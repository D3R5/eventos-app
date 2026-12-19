import { router } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import { EventForm, emptyEventValues, toEventInput, type EventFormValues } from '@/features/events/event-form';
import { services } from '@/services';

export default function NewEventScreen() {
  const [initialValues] = useState(emptyEventValues);

  const create = async (values: EventFormValues) => {
    const created = await services.events.create(toEventInput(values));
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
    />
  );
}
