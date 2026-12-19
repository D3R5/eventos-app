import { useCallback } from 'react';

import { ServiceError } from '@/contracts';
import type { CreateEventInput, Event, EventFilters, EventPage, UpdateEventInput } from '@/contracts';
import { cacheCreatedEvent, cacheUpdatedEvent, removeEventFromCaches } from '@/features/events/event-cache';
import { useEventList, type EventListQuery, type EventListState } from '@/features/events/use-event-list';
import { useSession } from '@/features/session/session-provider';
import { withRetry } from '@/lib/retry';
import { services } from '@/services';

const listAll = (filters?: EventFilters) => services.events.list(filters);

export type EventsLoader = (filters: EventFilters) => Promise<EventPage>;

const MUTATION_RETRY = { attempts: 3, baseDelayMs: 400, maxDelayMs: 4000 } as const;

export type UseEventsOptions = {
  /** Filtros del listado (sin `page`/`pageSize`, que los maneja el hook). */
  filters?: EventListQuery;
  /** Identificador de la fuente para la caché y la invalidación (por ejemplo "all", "created"). */
  scope?: string;
  /** Permite usar `listCreatedByMe` o `listAttending` en lugar de `list`. */
  loader?: EventsLoader;
};

export type UseEventsResult = EventListState & {
  createEvent: (input: CreateEventInput) => Promise<Event>;
  updateEvent: (eventId: string, input: UpdateEventInput) => Promise<Event>;
  deleteEvent: (eventId: string) => Promise<void>;
  attendEvent: (eventId: string) => Promise<Event>;
  cancelAttendance: (eventId: string) => Promise<Event>;
};

const NO_FILTERS: EventListQuery = {};

/**
 * Hook reutilizable de eventos (criterios 3, 7 y 9 · Enderson).
 *
 * Compone `useEventList` (sin duplicar la lógica de listado/paginación/caché) y expone
 * las mutaciones del contrato con reintentos y actualización de caché. Las pantallas
 * actuales pueden seguir usando `useEventList`/`useEvent`; este hook es la API común
 * para nuevas pantallas o para Ezequiel cuando quiera un único punto de entrada.
 *
 * - Los `ServiceError` (validación, permisos, sesión) no se reintentan.
 * - `createEvent` no se reintenta solo: evitaría duplicar el evento.
 * - `attendEvent`/`cancelAttendance` son idempotentes y sí se reintentan.
 * - Para la asistencia optimista en pantalla, usar además `useAttendance`.
 */
export function useEvents(options: UseEventsOptions = {}): UseEventsResult {
  const { filters = NO_FILTERS, scope = 'default', loader = listAll } = options;
  const { session } = useSession();
  const userId = session?.user.id ?? null;

  const list = useEventList(loader, filters, scope);

  const createEvent = useCallback(
    async (input: CreateEventInput) => {
      const created = await services.events.create(input);
      await cacheCreatedEvent(userId, created);
      return created;
    },
    [userId],
  );

  const updateEvent = useCallback(
    async (eventId: string, input: UpdateEventInput) => {
      const updated = await withRetry(() => services.events.update(eventId, input), MUTATION_RETRY);
      await cacheUpdatedEvent(userId, updated);
      return updated;
    },
    [userId],
  );

  const deleteEvent = useCallback(
    async (eventId: string) => {
      try {
        await withRetry(() => services.events.delete(eventId), MUTATION_RETRY);
      } catch (caught) {
        // Si el servidor ya lo había borrado, el resultado deseado se cumple igual.
        if (!(caught instanceof ServiceError && caught.code === 'NOT_FOUND')) throw caught;
      }
      await removeEventFromCaches(userId, eventId);
    },
    [userId],
  );

  const attendEvent = useCallback(
    async (eventId: string) => {
      const updated = await withRetry(() => services.events.attend(eventId), MUTATION_RETRY);
      await cacheUpdatedEvent(userId, updated);
      return updated;
    },
    [userId],
  );

  const cancelAttendance = useCallback(
    async (eventId: string) => {
      const updated = await withRetry(() => services.events.cancelAttendance(eventId), MUTATION_RETRY);
      await cacheUpdatedEvent(userId, updated);
      return updated;
    },
    [userId],
  );

  return {
    ...list,
    createEvent,
    updateEvent,
    deleteEvent,
    attendEvent,
    cancelAttendance,
  };
}
