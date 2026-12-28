/**
 * Lightweight short-lived cache for Firestore reads.
 * - In-memory Map with TTL + in-flight request deduplication (works on both server & client).
 * - Optional sessionStorage fallback on the client for small non-image CMS JSON docs.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export interface CacheOptions {
  ttlMs?: number;
  useSessionStorage?: boolean;
}

export const DEFAULT_CMS_TTL_MS = 2 * 60_000; // 2 minutes fresh
const STALE_WHILE_REVALIDATE_MS = 10 * 60_000; // serve stale up to 10 minutes while refreshing
const SESSION_PREFIX = 'zen_cms_cache:';
const MAX_SESSION_ENTRY_CHARS = 65_536; // 64 KB guard — never persist large Base64 blobs
const MAX_MEMORY_ENTRIES = 150;

const memoryCache = new Map<string, CacheEntry<unknown>>();
const inflightRequests = new Map<string, Promise<unknown>>();

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined';
}

function readFromSession<T>(key: string): CacheEntry<T> | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.sessionStorage.getItem(`${SESSION_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (typeof parsed?.expiresAt !== 'number' || parsed.expiresAt <= Date.now()) {
      window.sessionStorage.removeItem(`${SESSION_PREFIX}${key}`);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeToSession<T>(key: string, entry: CacheEntry<T>): void {
  if (!isBrowser()) return;
  try {
    const serialized = JSON.stringify(entry);
    // Guard against exceeding quota or caching Base64 images in sessionStorage
    if (serialized.length > MAX_SESSION_ENTRY_CHARS || serialized.includes('data:image/')) {
      return;
    }
    window.sessionStorage.setItem(`${SESSION_PREFIX}${key}`, serialized);
  } catch {
    /* ignore storage quota / privacy mode errors */
  }
}

function writeToMemory<T>(key: string, entry: CacheEntry<T>): void {
  if (memoryCache.size >= MAX_MEMORY_ENTRIES && !memoryCache.has(key)) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, entry);
}

export async function cachedFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: CacheOptions = {}
): Promise<T> {
  const ttlMs = options.ttlMs ?? DEFAULT_CMS_TTL_MS;
  const useSession = options.useSessionStorage ?? false;
  const now = Date.now();

  const memEntry = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (memEntry) {
    if (memEntry.expiresAt > now) {
      return memEntry.value;
    }
    // Serve slightly stale value immediately and revalidate in the background
    if (now - memEntry.expiresAt <= STALE_WHILE_REVALIDATE_MS && !inflightRequests.has(key)) {
      const refresh = fetcher()
        .then(value => {
          const entry: CacheEntry<T> = { value, expiresAt: Date.now() + ttlMs };
          writeToMemory(key, entry);
          if (useSession) writeToSession(key, entry);
          return value;
        })
        .catch(() => memEntry.value)
        .finally(() => {
          inflightRequests.delete(key);
        });
      inflightRequests.set(key, refresh);
      return memEntry.value;
    }
  }

  if (useSession) {
    const sessionEntry = readFromSession<T>(key);
    if (sessionEntry) {
      writeToMemory(key, sessionEntry);
      return sessionEntry.value;
    }
  }

  const pending = inflightRequests.get(key) as Promise<T> | undefined;
  if (pending) {
    return pending;
  }

  const request = fetcher()
    .then(value => {
      const entry: CacheEntry<T> = { value, expiresAt: Date.now() + ttlMs };
      writeToMemory(key, entry);
      if (useSession) {
        writeToSession(key, entry);
      }
      return value;
    })
    .finally(() => {
      inflightRequests.delete(key);
    });

  inflightRequests.set(key, request);
  return request;
}

export function invalidateCmsCache(prefix?: string): void {
  if (!prefix) {
    memoryCache.clear();
  } else {
    for (const key of Array.from(memoryCache.keys())) {
      if (key.startsWith(prefix)) {
        memoryCache.delete(key);
      }
    }
  }

  if (!isBrowser()) return;
  try {
    const fullPrefix = prefix ? `${SESSION_PREFIX}${prefix}` : SESSION_PREFIX;
    const toRemove: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith(fullPrefix)) {
        toRemove.push(k);
      }
    }
    toRemove.forEach(k => window.sessionStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}
