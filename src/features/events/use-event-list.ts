import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { Event, EventFilters, EventPage } from '@/contracts';
import { useSession } from '@/features/session/session-provider';
import { errorMessage } from '@/lib/errors';
import { withRetry } from '@/lib/retry';

import { readCachedList, writeCachedList } from './event-cache';

export type EventListQuery = Omit<EventFilters, 'page' | 'pageSize'>;
export type EventListLoader = (filters: EventFilters) => Promise<EventPage>;

export type EventListState = {
  items: Event[];
  status: 'loading' | 'ready' | 'error';
  /** Último error; con eventos ya cargados se muestra como aviso sobre la lista. */
  error: string | null;
  /** true cuando lo visible salió de la caché local y aún no se revalidó con la API. */
  fromCache: boolean;
  total: number;
  hasNextPage: boolean;
  refreshing: boolean;
  loadingMore: boolean;
  refresh: () => void;
  retry: () => void;
  loadMore: () => void;
};

const PAGE_SIZE = 10;

const RETRY_OPTIONS = { attempts: 3, baseDelayMs: 400, maxDelayMs: 4000 } as const;

function mergeEvents(current: Event[], incoming: Event[]): Event[] {
  const known = new Set(current.map((event) => event.id));
  const next = [...current];
  for (const event of incoming) {
    if (!known.has(event.id)) {
      known.add(event.id);
      next.push(event);
    }
  }
  return next;
}

/**
 * Lista paginada de eventos con caché local por usuario y reintentos de red.
 * - Al enfocar, muestra primero la caché disponible (abrir sin conexión) y revalida con la API.
 * - Revalida al volver a la pantalla y descarta respuestas viejas si cambian los filtros.
 * - La paginación usa `page`, `pageSize`, `total` y `hasNextPage` del contrato.
 * - `scope` distingue fuentes distintas (por ejemplo "created" y "attending").
 *
 * La caché es de solo lectura local: no se sincroniza nada con el backend.
 */
export function useEventList(loader: EventListLoader, query: EventListQuery, scope = 'default'): EventListState {
  const { session } = useSession();
  const userId = session?.user.id ?? null;

  const [items, setItems] = useState<Event[]>([]);
  const [status, setStatus] = useState<EventListState['status']>('loading');
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const queryRef = useRef(query);
  queryRef.current = query;
  const requestId = useRef(0);
  const loadedKey = useRef<string | null>(null);
  const focusKey = useRef<string | null>(null);
  const itemsRef = useRef<Event[]>([]);
  const signalRef = useRef<{ cancelled: boolean }>({ cancelled: false });

  useEffect(
    () => () => {
      signalRef.current.cancelled = true;
    },
    [],
  );

  const key = `${userId ?? 'anon'}:${scope}:${JSON.stringify(query)}`;

  const loadFirstPage = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent') => {
      const id = ++requestId.current;
      signalRef.current.cancelled = true;
      const signal = { cancelled: false };
      signalRef.current = signal;

      const currentQuery = queryRef.current;
      let cacheLoaded = false;

      if (mode === 'initial') {
        setStatus('loading');
        setError(null);
        setFromCache(false);
        // 1) Caché primero: si existe, se muestra ya y se revalida en la misma ejecución.
        const cached = await readCachedList(userId, scope, currentQuery);
        if (id !== requestId.current) return;
        if (cached) {
          cacheLoaded = true;
          itemsRef.current = cached.data.items;
          setItems(cached.data.items);
          setTotal(cached.data.total);
          setPage(cached.data.page);
          setHasNextPage(cached.data.hasNextPage);
          setFromCache(true);
          setStatus('ready');
        }
      }
      if (mode === 'refresh') setRefreshing(true);

      try {
        // 2) Red con reintentos (lectura idempotente). El guardia `id` descarta respuestas viejas.
        const result = await withRetry(
          () => loaderRef.current({ ...currentQuery, page: 1, pageSize: PAGE_SIZE }),
          { ...RETRY_OPTIONS, signal },
        );
        if (id !== requestId.current) return;
        const fresh: EventPage = { ...result, page: 1 };
        itemsRef.current = fresh.items;
        setItems(fresh.items);
        setTotal(fresh.total);
        setPage(1);
        setHasNextPage(fresh.hasNextPage);
        setError(null);
        setFromCache(false);
        setStatus('ready');
        void writeCachedList(userId, scope, currentQuery, fresh);
      } catch (caught) {
        if (id !== requestId.current) return;
        setError(errorMessage(caught));
        // Con caché o eventos ya visibles se conservan; solo se avisa del error.
        if (mode === 'initial' && !cacheLoaded) setStatus('error');
      } finally {
        if (id === requestId.current) setRefreshing(false);
      }
    },
    [scope, userId],
  );

  // Carga inicial por clave. No depende solo del foco porque, al cambiar de sesión,
  // el navegador puede montar la pestaña visible sin emitir el primer evento de foco.
  useEffect(() => {
    if (loadedKey.current === key) return;
    loadedKey.current = key;
    void loadFirstPage('initial');
  }, [key, loadFirstPage]);

  // Al volver a la pantalla se revalida en silencio. Si el foco llega antes de que
  // termine la primera carga, se usa la ruta "initial" (caché primero) para no quedar en blanco.
  useFocusEffect(
    useCallback(() => {
      if (loadedKey.current !== key || focusKey.current !== key) {
        loadedKey.current = key;
        focusKey.current = key;
        void loadFirstPage('initial');
        return;
      }
      void loadFirstPage('silent');
    }, [key, loadFirstPage]),
  );

  const loadMore = useCallback(async () => {
    if (!hasNextPage || loadingMore || status !== 'ready') return;
    const id = requestId.current;
    const signal = signalRef.current;
    setLoadingMore(true);
    try {
      const result = await withRetry(
        () => loaderRef.current({ ...queryRef.current, page: page + 1, pageSize: PAGE_SIZE }),
        { attempts: 2, baseDelayMs: 400, maxDelayMs: 2000, signal },
      );
      if (id !== requestId.current) return;
      const combined = mergeEvents(itemsRef.current, result.items);
      itemsRef.current = combined;
      setItems(combined);
      setTotal(result.total);
      setPage(result.page);
      setHasNextPage(result.hasNextPage);
      setError(null);
      void writeCachedList(userId, scope, queryRef.current, {
        items: combined,
        page: result.page,
        pageSize: result.pageSize,
        total: result.total,
        hasNextPage: result.hasNextPage,
      });
    } catch (caught) {
      if (id === requestId.current) setError(errorMessage(caught));
    } finally {
      if (id === requestId.current) setLoadingMore(false);
    }
  }, [hasNextPage, loadingMore, page, scope, status, userId]);

  return {
    items,
    status,
    error,
    fromCache,
    total,
    hasNextPage,
    refreshing,
    loadingMore,
    refresh: () => void loadFirstPage('refresh'),
    retry: () => void loadFirstPage('initial'),
    loadMore: () => void loadMore(),
  };
}
