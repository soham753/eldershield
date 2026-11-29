type CacheEntry<T> = { pending?: Promise<T>; value?: T; expiresAt: number };

/** Share duplicate reads briefly; invalidation prevents old in-flight reads from repopulating the cache. */
export function createRequestCache() {
  const entries = new Map<string, CacheEntry<unknown>>();

  function read<T>(key: string, load: () => Promise<T>, ttlMs: number): Promise<T> {
    const existing = entries.get(key) as CacheEntry<T> | undefined;
    if (existing?.pending) return existing.pending;
    if (existing && 'value' in existing && existing.expiresAt > Date.now()) return Promise.resolve(existing.value as T);

    const entry: CacheEntry<T> = { expiresAt: 0 };
    const pending = Promise.resolve().then(load).then((value) => {
      if (entries.get(key) === entry) {
        entry.value = value;
        entry.expiresAt = Date.now() + ttlMs;
        delete entry.pending;
      }
      return value;
    }).catch((error) => {
      if (entries.get(key) === entry) entries.delete(key);
      throw error;
    });
    entry.pending = pending;
    entries.set(key, entry);
    return pending;
  }

  function invalidate(prefix: string) {
    for (const key of entries.keys()) if (key.startsWith(prefix)) entries.delete(key);
  }

  return { read, invalidate };
}
