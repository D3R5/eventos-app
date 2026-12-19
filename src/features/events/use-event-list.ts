import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import type { Event, EventFilters, EventPage } from '@/contracts';
import { errorMessage } from '@/lib/errors';

// NOTA para Enderson: este hook es la versión mínima para que las pantallas funcionen
// con los servicios simulados. La caché sin conexión, los reintentos y la actualización
// optimista se pueden agregar aquí (o reemplazarlo) sin cambiar las pantallas,
// mientras se mantenga el mismo valor de retorno (`EventListState`).

export type EventListQuery = Omit<EventFilters, 'page' | 'pageSize'>;
export type EventListLoader = (filters: EventFilters) => Promise<EventPage>;

export type EventListState = {
  items: Event[];
  status: 'loading' | 'ready' | 'error';
  /** Último error; con eventos ya cargados se muestra como aviso sobre la lista. */
  error: string | null;
  total: number;
  hasNextPage: boolean;
  refreshing: boolean;
  loadingMore: boolean;
  refresh: () => void;
  retry: () => void;
  loadMore: () => void;
};

const PAGE_SIZE = 10;

/**
 * Lista paginada de eventos. Recarga al volver a la pantalla (por ejemplo, después de
 * crear o editar un evento) y descarta respuestas viejas si cambian los filtros.
 * `scope` distingue fuentes distintas (por ejemplo "creados" y "asistiré").
 */
export function useEventList(loader: EventListLoader, query: EventListQuery, scope = 'default'): EventListState {
  const [items, setItems] = useState<Event[]>([]);
  const [status, setStatus] = useState<EventListState['status']>('loading');
  const [error, setError] = useState<string | null>(null);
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
  const hasItems = useRef(false);
  const loadedKey = useRef<string | null>(null);

  const key = `${scope}:${JSON.stringify(query)}`;

  const loadFirstPage = useCallback(async (mode: 'initial' | 'refresh' | 'silent') => {
    const id = ++requestId.current;
    if (mode === 'initial') {
      setStatus('loading');
      setError(null);
    }
    if (mode === 'refresh') setRefreshing(true);

    try {
      const result = await loaderRef.current({ ...queryRef.current, page: 1, pageSize: PAGE_SIZE });
      if (id !== requestId.current) return;
      hasItems.current = result.items.length > 0;
      setItems(result.items);
      setTotal(result.total);
      setPage(1);
      setHasNextPage(result.hasNextPage);
      setError(null);
      setStatus('ready');
    } catch (caught) {
      if (id !== requestId.current) return;
      setError(errorMessage(caught));
      // Si ya había eventos en pantalla, se conservan y solo se avisa del error.
      if (mode === 'initial' || !hasItems.current) setStatus('error');
    } finally {
      if (id === requestId.current) setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      const mode = loadedKey.current === key ? 'silent' : 'initial';
      loadedKey.current = key;
      void loadFirstPage(mode);
    }, [key, loadFirstPage]),
  );

  const loadMore = useCallback(async () => {
    if (!hasNextPage || loadingMore || status !== 'ready') return;
    const id = requestId.current;
    setLoadingMore(true);
    try {
      const result = await loaderRef.current({ ...queryRef.current, page: page + 1, pageSize: PAGE_SIZE });
      if (id !== requestId.current) return;
      setItems((current) => {
        const known = new Set(current.map((event) => event.id));
        return [...current, ...result.items.filter((event) => !known.has(event.id))];
      });
      setTotal(result.total);
      setPage(result.page);
      setHasNextPage(result.hasNextPage);
    } catch (caught) {
      if (id === requestId.current) setError(errorMessage(caught));
    } finally {
      if (id === requestId.current) setLoadingMore(false);
    }
  }, [hasNextPage, loadingMore, page, status]);

  return {
    items,
    status,
    error,
    total,
    hasNextPage,
    refreshing,
    loadingMore,
    refresh: () => void loadFirstPage('refresh'),
    retry: () => void loadFirstPage('initial'),
    loadMore: () => void loadMore(),
  };
}
