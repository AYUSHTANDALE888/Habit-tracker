interface CacheEntry<T> {
    data: T;
    updatedAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
let activeScopeUserId: string | null = null;

export function setCacheUserScope(userId: string | null): void {
    if (activeScopeUserId !== userId) {
        cache.clear();
        activeScopeUserId = userId;
    }
}

export function clearQueryCache(): void {
    cache.clear();
}

export function getCachedValue<T>(key: string): T | undefined {
    const entry = cache.get(key);
    return entry ? (entry.data as T) : undefined;
}

export function setCachedValue<T>(key: string, data: T): void {
    cache.set(key, { data, updatedAt: Date.now() });
}

export function invalidateCachePrefix(prefix: string): void {
    for (const key of cache.keys()) {
        if (key.startsWith(prefix)) {
            cache.delete(key);
        }
    }
}

export function invalidateHabitAnalyticsCaches(habitId?: string): void {
    invalidateCachePrefix('ledger:');
    invalidateCachePrefix('stats:');
    invalidateCachePrefix('cohort:');
    invalidateCachePrefix('profile:');
    invalidateCachePrefix('weekly:');
    if (habitId) {
        invalidateCachePrefix(`habit:${habitId}:`);
    }
}

export function invalidateAllHabitCaches(): void {
    invalidateCachePrefix('habits:');
    invalidateCachePrefix('streaks:');
    invalidateHabitAnalyticsCaches();
}
