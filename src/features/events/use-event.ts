import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { Event } from '@/contracts';
import { useSession } from '@/features/session/session-provider';
import { errorMessage } from '@/lib/errors';
import { withRetry } from '@/lib/retry';
import { services } from '@/services';

import { cacheUpdatedEvent, readCachedEvent, removeEventFromCaches } from './event-cache';

const RETRY_OPTIONS = { attempts: 3, baseDelayMs: 400, maxDelayMs: 4000 } as const;

type Status = 'loading' | 'ready' | 'not-found' | 'error';

/**
 * Un evento por ID, con caché local y reintentos.
 * - Al abrir sin conexión muestra la copia local (solo lectura: no afirma que esté sincronizada).
 * - Revalida cada vez que la pantalla recibe foco.
 * - `setEvent` mantiene actualizada la caché del detalle y de las listas (lo usa la
 *   actualización optimista de asistencia).
 */
export function useEvent(eventId: string | undefined) {
  const { session } = useSession();
  const userId = session?.user.id ?? null;

  const [event, setEventState] = useState<Event | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const requestId = useRef(0);
  // ID del evento que ya está en el estado (de red o de caché). null = todavía no hay datos.
  const dataId = useRef<string | null>(null);
  const signalRef = useRef<{ cancelled: boolean }>({ cancelled: false });

  useEffect(
    () => () => {
      signalRef.current.cancelled = true;
    },
    [],
  );

  const setEvent = useCallback(
    (next: Event | null) => {
      setEventState(next);
      if (next) void cacheUpdatedEvent(userId, next);
    },
    [userId],
  );

  const load = useCallback(async () => {
    const id = ++requestId.current;
    signalRef.current.cancelled = true;
    const signal = { cancelled: false };
    signalRef.current = signal;

    if (!eventId) {
      dataId.current = null;
      setEventState(null);
      setStatus('not-found');
      return;
    }

    // Si cambió el ID, los datos que había en estado no son de este evento.
    const hasCurrentData = dataId.current === eventId;
    let cacheLoaded = false;

    if (!hasCurrentData) {
      dataId.current = null;
      setEventState(null);
      setStatus('loading');
      setError(null);
      setFromCache(false);
      // Caché primero para abrir el detalle sin conexión.
      const cached = await readCachedEvent(userId, eventId);
      if (id !== requestId.current) return;
      if (cached) {
        cacheLoaded = true;
        dataId.current = eventId;
        setEventState(cached.data);
        setFromCache(true);
        setStatus('ready');
      }
    }

    try {
      const result = await withRetry(() => services.events.getById(eventId), { ...RETRY_OPTIONS, signal });
      if (id !== requestId.current) return;
      if (result) {
        dataId.current = eventId;
        setEventState(result);
        void cacheUpdatedEvent(userId, result);
        setError(null);
        setFromCache(false);
        setStatus('ready');
      } else {
        dataId.current = null;
        setEventState(null);
        void removeEventFromCaches(userId, eventId);
        setError(null);
        setStatus('not-found');
      }
    } catch (caught) {
      if (id !== requestId.current) return;
      setError(errorMessage(caught));
      // Si hay evento en pantalla o en caché se conserva y solo se avisa.
      if (!hasCurrentData && !cacheLoaded) setStatus('error');
    }
  }, [eventId, userId]);

  // Carga inicial por montaje/ID. No depende solo del foco porque, al cambiar de sesión
  // o entrar por un enlace, el navegador puede montar la pantalla sin emitir el primer foco.
  const lastEffectId = useRef<string | null | 'unset'>('unset');
  useEffect(() => {
    const current = eventId ?? null;
    if (lastEffectId.current === current) return;
    lastEffectId.current = current;
    void load();
  }, [eventId, load]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return { event, setEvent, status, error, fromCache, reload: load };
}
