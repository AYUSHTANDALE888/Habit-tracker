import { Redis } from '@upstash/redis';
import {
    rateLimit,
    type IncrementResponse,
    type Options,
    type RateLimitRequestHandler,
    type Store,
} from 'express-rate-limit';
import { getUpstashRedisConfig } from '../config/env';

const INCREMENT_SCRIPT = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
local ttl = redis.call('PTTL', KEYS[1])
if ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return { current, ttl }
`;

export class RateLimitStoreError extends Error {
    constructor(message = 'Rate limiting service temporarily unavailable') {
        super(message);
        this.name = 'RateLimitStoreError';
    }
}

class UpstashRateLimitStore implements Store {
    readonly localKeys = false;
    readonly prefix: string;
    private windowMs: number;
    private readonly redis: Redis;

    constructor(redis: Redis, prefix: string, windowMs: number) {
        this.redis = redis;
        this.prefix = prefix;
        this.windowMs = windowMs;
    }

    init(options: Options): void {
        this.windowMs = options.windowMs;
    }

    private formatKey(key: string): string {
        return `${this.prefix}${key}`;
    }

    async increment(key: string): Promise<IncrementResponse> {
        try {
            const result = await this.redis.eval<[string], [number, number]>(
                INCREMENT_SCRIPT,
                [this.formatKey(key)],
                [String(this.windowMs)]
            );
            if (!Array.isArray(result) || result.length < 2) {
                throw new Error('Unexpected rate limiter response');
            }
            const totalHits = Number(result[0]);
            const ttlMs = Math.max(0, Number(result[1]));
            if (!Number.isFinite(totalHits) || totalHits < 1) {
                throw new Error('Invalid hit counter value');
            }
            return {
                totalHits,
                resetTime: new Date(Date.now() + ttlMs),
            };
        } catch {
            throw new RateLimitStoreError();
        }
    }

    async decrement(key: string): Promise<void> {
        try {
            await this.redis.decr(this.formatKey(key));
        } catch {
            throw new RateLimitStoreError();
        }
    }

    async resetKey(key: string): Promise<void> {
        try {
            await this.redis.del(this.formatKey(key));
        } catch {
            throw new RateLimitStoreError();
        }
    }
}

let cachedRedisClient: Redis | null | undefined;

function getSharedRedisClient(): Redis | null {
    if (cachedRedisClient !== undefined) {
        return cachedRedisClient;
    }

    const config = getUpstashRedisConfig();
    if (!config) {
        cachedRedisClient = null;
        return null;
    }

    cachedRedisClient = new Redis({
        url: config.url,
        token: config.token,
        retry: {
            retries: 1,
            backoff: () => 50,
        },
    });
    return cachedRedisClient;
}

export interface AuthRateLimiterConfig {
    prefix: string;
    windowMs: number;
    max: number;
    message: { error: string };
}

export function createAuthRateLimiter(config: AuthRateLimiterConfig): RateLimitRequestHandler {
    const redis = getSharedRedisClient();
    const store = redis ? new UpstashRateLimitStore(redis, config.prefix, config.windowMs) : undefined;

    return rateLimit({
        windowMs: config.windowMs,
        max: config.max,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        message: config.message,
        passOnStoreError: false,
        ...(store ? { store } : {}),
    });
}
