import NodeCache from "node-cache";

export interface CacheAdapter {
  get<T>(key: string): T | undefined;
  set<T>(key: string, value: T, ttlSeconds?: number): boolean;
  del(key: string): number;
  flush(): void;
}

const store = new NodeCache({ stdTTL: 3600, checkperiod: 600, useClones: false });

export const cache: CacheAdapter = {
  get<T>(key: string): T | undefined {
    return store.get<T>(key);
  },
  set<T>(key: string, value: T, ttlSeconds?: number): boolean {
    if (ttlSeconds !== undefined) {
      return store.set(key, value, ttlSeconds);
    }
    return store.set(key, value);
  },
  del(key: string): number {
    return store.del(key);
  },
  flush(): void {
    store.flushAll();
  },
};
