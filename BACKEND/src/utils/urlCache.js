const DEFAULT_MAX_ENTRIES = 20000;
const HIT_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MISS_TTL_MS = 30 * 1000; // 30 seconds

export const MISS_SENTINEL = "__NOT_FOUND__";

class BoundedLruCache {
  constructor(maxEntries = DEFAULT_MAX_ENTRIES) {
    this.maxEntries = maxEntries;
    this.store = new Map();
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return undefined;

    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return undefined;
    }

    // Refresh LRU recency
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key, value, ttlMs = HIT_TTL_MS) {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }

    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  delete(key) {
    this.store.delete(key);
  }
}

const urlCache = new BoundedLruCache(DEFAULT_MAX_ENTRIES);

export const getCachedUrl = (shortUrl) => urlCache.get(shortUrl);

export const setCachedUrl = (shortUrl, fullUrl) => {
  urlCache.set(shortUrl, fullUrl, HIT_TTL_MS);
};

export const setCachedUrlMiss = (shortUrl) => {
  urlCache.set(shortUrl, MISS_SENTINEL, MISS_TTL_MS);
};

export const deleteCachedUrl = (shortUrl) => {
  urlCache.delete(shortUrl);
};
