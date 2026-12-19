import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import type { Event } from '@/contracts';
import { errorMessage } from '@/lib/errors';
import { services } from '@/services';

type Status = 'loading' | 'ready' | 'not-found' | 'error';

/** Un evento por ID. Se vuelve a leer cada vez que la pantalla recibe el foco. */
export function useEvent(eventId: string | undefined) {
  const [event, setEvent] = useState<Event | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const loaded = useRef(false);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    if (!eventId) {
      setStatus('not-found');
      return;
    }
    if (!loaded.current) setStatus('loading');
    try {
      const result = await services.events.getById(eventId);
      if (id !== requestId.current) return;
      loaded.current = true;
      setEvent(result);
      setError(null);
      setStatus(result ? 'ready' : 'not-found');
    } catch (caught) {
      if (id !== requestId.current) return;
      setError(errorMessage(caught));
      if (!loaded.current) setStatus('error');
    }
  }, [eventId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return { event, setEvent, status, error, reload: load };
}
