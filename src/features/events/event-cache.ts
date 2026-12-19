import type { Event, EventPage } from '@/contracts';
import { clearCachePrefix, readCache, removeCache, updateCachePrefix, writeCache, type CacheRead } from '@/lib/cache';

/**
 * Claves de caché de eventos, separadas por usuario (`u:<id>`) para que una cuenta
 * nunca lea datos de otra. La caché es siempre una copia local de lo último consultado:
 * no implica sincronización con el backend.
 */

/** La caché se muestra de inmediato y se revalida en segundo plano; esto solo marca obsolescencia. */
export const EVENT_CACHE_MAX_AGE_MS = 5 * 60_000;

const userPrefix = (userId: string) => `u:${userId}:`;
const listPrefix = (userId: string) => `${userPrefix(userId)}list:`;
const detailKey = (userId: string, eventId: string) => `${userPrefix(userId)}event:${eventId}`;
const listKey = (userId: string, scope: string, query: object) =>
  `${listPrefix(userId)}${scope}:${JSON.stringify(query)}`;

export function readCachedList(
  userId: string | null,
  scope: string,
  query: object,
): Promise<CacheRead<EventPage> | null> {
  if (!userId) return Promise.resolve(null);
  return readCache<EventPage>(listKey(userId, scope, query), EVENT_CACHE_MAX_AGE_MS);
}

export function writeCachedList(
  userId: string | null,
  scope: string,
  query: object,
  page: EventPage,
): Promise<void> {
  if (!userId) return Promise.resolve();
  return writeCache(listKey(userId, scope, query), page);
}

export function readCachedEvent(userId: string | null, eventId: string): Promise<CacheRead<Event> | null> {
  if (!userId) return Promise.resolve(null);
  return readCache<Event>(detailKey(userId, eventId), EVENT_CACHE_MAX_AGE_MS);
}

export function writeCachedEvent(userId: string | null, event: Event): Promise<void> {
  if (!userId) return Promise.resolve();
  return writeCache(detailKey(userId, event.id), event);
}

export function removeCachedEvent(userId: string | null, eventId: string): Promise<void> {
  if (!userId) return Promise.resolve();
  return removeCache(detailKey(userId, eventId));
}

/**
 * Actualiza el detalle y reemplaza el evento (por id) en las listas ya cacheadas.
 * El actualizador es idempotente: si se aplica dos veces deja el mismo resultado.
 */
export async function cacheUpdatedEvent(userId: string | null, event: Event): Promise<void> {
  if (!userId) return;
  await writeCachedEvent(userId, event);
  await updateCachePrefix<EventPage>(listPrefix(userId), (page) => ({
    ...page,
    items: page.items.map((item) => (item.id === event.id ? event : item)),
  }));
}

/**
 * Guarda el evento nuevo en el detalle e invalida las listas: según sus filtros
 * (fechas, categoría, búsqueda) el evento puede o no aparecer en cada una, así que
 * se pedirán de nuevo en el siguiente foco.
 */
export async function cacheCreatedEvent(userId: string | null, event: Event): Promise<void> {
  if (!userId) return;
  await writeCachedEvent(userId, event);
  await clearCachePrefix(listPrefix(userId));
}

/** Quita el evento del detalle y de todas las listas cacheadas. */
export async function removeEventFromCaches(userId: string | null, eventId: string): Promise<void> {
  if (!userId) return;
  await removeCachedEvent(userId, eventId);
  await updateCachePrefix<EventPage>(listPrefix(userId), (page) => {
    const had = page.items.some((item) => item.id === eventId);
    if (!had) return page;
    return {
      ...page,
      items: page.items.filter((item) => item.id !== eventId),
      total: Math.max(0, page.total - 1),
    };
  });
}
