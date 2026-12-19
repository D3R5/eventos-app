import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Caché local en AsyncStorage (JSON).
 * Se eligió AsyncStorage sobre Expo SQLite porque los datos de la app son documentos
 * pequeños (páginas de eventos y eventos individuales), no consultas relacionales.
 * La caché es siempre una optimización: si el almacenamiento falla, la app sigue funcionando.
 */

export type CacheEntry<T> = {
  data: T;
  savedAt: number;
};

export type CacheRead<T> = {
  data: T;
  savedAt: number;
  /** true si superó el tiempo de vigencia (se devuelve igual, marcado como obsoleto). */
  stale: boolean;
};

const PREFIX = 'eventos:cache:v1:';

// Copia en memoria por si AsyncStorage no está disponible (por ejemplo en web o un fallo puntual).
const memory = new Map<string, CacheEntry<unknown>>();

function fullKey(key: string): string {
  return `${PREFIX}${key}`;
}

function isEntry(value: unknown): value is CacheEntry<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'savedAt' in value &&
    typeof (value as { savedAt: unknown }).savedAt === 'number' &&
    'data' in value
  );
}

export async function readCache<T>(key: string, maxAgeMs: number): Promise<CacheRead<T> | null> {
  let entry = memory.get(key);
  if (!entry) {
    try {
      const raw = await AsyncStorage.getItem(fullKey(key));
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      if (!isEntry(parsed)) return null;
      entry = parsed;
      memory.set(key, entry);
    } catch {
      return null;
    }
  }
  if (!entry) return null;
  return {
    data: entry.data as T,
    savedAt: entry.savedAt,
    stale: Date.now() - entry.savedAt > maxAgeMs,
  };
}

export async function writeCache<T>(key: string, data: T): Promise<void> {
  const entry: CacheEntry<T> = { data, savedAt: Date.now() };
  memory.set(key, entry);
  try {
    await AsyncStorage.setItem(fullKey(key), JSON.stringify(entry));
  } catch {
    // La caché es opcional: si no se puede persistir, se conserva la copia en memoria.
  }
}

export async function removeCache(key: string): Promise<void> {
  memory.delete(key);
  try {
    await AsyncStorage.removeItem(fullKey(key));
  } catch {
    // Sin acción: el dato ya no está en memoria.
  }
}

/** Borra todas las claves cacheadas que empiecen por `prefix` (por ejemplo, las de un usuario). */
export async function clearCachePrefix(prefix: string): Promise<void> {
  for (const key of [...memory.keys()]) {
    if (key.startsWith(prefix)) memory.delete(key);
  }
  try {
    const keys = await AsyncStorage.getAllKeys();
    const target = keys.filter((key) => key.startsWith(fullKey(prefix)));
    if (target.length > 0) await AsyncStorage.multiRemove(target);
  } catch {
    // Sin acción: el almacenamiento no respondió.
  }
}

/**
 * Aplica `updater` a todas las entradas cuya clave lógica empiece por `prefix`.
 * Pensado para actualizadores idempotentes (por ejemplo "reemplaza el evento con este id").
 */
export async function updateCachePrefix<T>(prefix: string, updater: (data: T) => T): Promise<void> {
  const processed = new Set<string>();

  const applyEntry = (key: string, entry: CacheEntry<unknown>): CacheEntry<unknown> => {
    const updated: CacheEntry<unknown> = { data: updater(entry.data as T), savedAt: Date.now() };
    memory.set(key, updated);
    processed.add(key);
    return updated;
  };

  for (const [key, entry] of [...memory.entries()]) {
    if (key.startsWith(prefix)) applyEntry(key, entry);
  }

  try {
    const keys = await AsyncStorage.getAllKeys();
    const matching = keys.filter((key) => key.startsWith(fullKey(prefix)));
    for (const storageKey of matching) {
      try {
        const key = storageKey.slice(PREFIX.length);
        if (processed.has(key)) {
          // Ya se actualizó en memoria; se persiste para no perder el cambio.
          const entry = memory.get(key);
          if (entry) await AsyncStorage.setItem(storageKey, JSON.stringify(entry));
          continue;
        }
        const raw = await AsyncStorage.getItem(storageKey);
        if (!raw) continue;
        const parsed: unknown = JSON.parse(raw);
        if (!isEntry(parsed)) continue;
        const updated = applyEntry(key, parsed);
        await AsyncStorage.setItem(storageKey, JSON.stringify(updated));
      } catch {
        // Entrada corrupta o inaccesible: se ignora y se sigue con las demás.
      }
    }
  } catch {
    // La caché es opcional.
  }
}
