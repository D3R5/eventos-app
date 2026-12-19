import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { services } from '@/services';

import { addDays, dayKey } from './format';

export type EventsOverview = {
  /** Días de la semana que tienen al menos un evento (para los puntos de la tira). */
  daysWithEvents: Set<string>;
  weekCount: number | null;
  attendingCount: number | null;
  createdCount: number | null;
};

const EMPTY: EventsOverview = { daysWithEvents: new Set(), weekCount: null, attendingCount: null, createdCount: null };

/**
 * Datos de la tira de días y de la tarjeta de resumen. Son informativos: si una consulta
 * falla, ese número se muestra como "–" y la lista sigue funcionando.
 */
export function useEventsOverview(weekStart: Date): EventsOverview {
  const [overview, setOverview] = useState<EventsOverview>(EMPTY);
  const weekKey = dayKey(weekStart);

  const load = useCallback(() => {
    let active = true;
    const now = new Date().toISOString();
    const from = new Date(`${weekKey}T00:00:00`);
    const to = addDays(from, 7);

    void Promise.allSettled([
      // 100 es el máximo por página del contrato; alcanza para marcar los días de una semana.
      services.events.list({ startsFrom: from.toISOString(), startsBefore: to.toISOString(), pageSize: 100 }),
      services.events.listAttending({ startsFrom: now, pageSize: 1 }),
      services.events.listCreatedByMe({ startsFrom: now, pageSize: 1 }),
    ]).then(([week, attending, created]) => {
      if (!active) return;
      setOverview({
        daysWithEvents:
          week.status === 'fulfilled'
            ? new Set(week.value.items.map((event) => dayKey(new Date(event.startsAt))))
            : new Set(),
        weekCount: week.status === 'fulfilled' ? week.value.total : null,
        attendingCount: attending.status === 'fulfilled' ? attending.value.total : null,
        createdCount: created.status === 'fulfilled' ? created.value.total : null,
      });
    });

    return () => {
      active = false;
    };
  }, [weekKey]);

  // Carga inicial por montaje: al entrar tras el login, el primer foco puede no emitirse.
  useEffect(() => load(), [load]);

  useFocusEffect(
    useCallback(() => {
      return load();
    }, [load]),
  );

  return overview;
}
