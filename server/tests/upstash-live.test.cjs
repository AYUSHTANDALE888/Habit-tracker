const assert = require('assert');
const crypto = require('crypto');
const path = require('path');

const SERVER_ROOT = path.resolve(__dirname, '..');
const ENV_JS = path.resolve(SERVER_ROOT, 'dist/config/env.js');
const { Redis } = require(require.resolve('@upstash/redis', { paths: [SERVER_ROOT] }));
const { getUpstashRedisConfig } = require(ENV_JS);

const TEST_KEY_PREFIX = 'habitflow:connectivity-test:';
const TEST_TTL_SECONDS = 60;
const TEST_WINDOW_MS = 30_000;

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

function sanitizeError(err, config) {
    let message = err instanceof Error ? err.message : String(err ?? 'Unknown error');
    if (config && config.token) {
        message = message.split(config.token).join('[REDACTED_TOKEN]');
    }
    if (config && config.url) {
        message = message.split(config.url).join('[REDACTED_URL]');
    }
    message = message.replace(/https?:\/\/\S+/gi, '[REDACTED_URL]');
    message = message.replace(/Bearer\s+\S+/gi, 'Bearer [REDACTED_TOKEN]');
    return message;
}

async function main() {
    let config;
    try {
        config = getUpstashRedisConfig();
    } catch (err) {
        console.error('UPSTASH_LIVE_FAIL: Invalid or missing configuration:', sanitizeError(err, null));
        process.exit(1);
    }

    if (!config) {
        console.error(
            'UPSTASH_LIVE_FAIL: UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required to run live connectivity checks.'
        );
        process.exit(1);
    }

    const redis = new Redis({
        url: config.url,
        token: config.token,
        retry: {
            retries: 1,
            backoff: () => 50,
        },
    });

    const testKey = `${TEST_KEY_PREFIX}${crypto.randomUUID()}`;
    let cleanupOk = false;

    try {
        // 1. Write with short TTL (60s max)
        const setResult = await redis.set(testKey, '1', { ex: TEST_TTL_SECONDS });
        assert.strictEqual(setResult, 'OK', `Expected SET to return OK, got ${String(setResult)}`);

        // 2. Read back
        const getResult = await redis.get(testKey);
        assert.strictEqual(String(getResult), '1', `Expected GET to return 1, got ${String(getResult)}`);

        // 3. Increment and verify count + TTL bounds
        const incrResult = await redis.incr(testKey);
        assert.strictEqual(Number(incrResult), 2, `Expected INCR to return 2, got ${String(incrResult)}`);

        const ttlSeconds = await redis.ttl(testKey);
        assert(
            Number.isFinite(ttlSeconds) && ttlSeconds > 0 && ttlSeconds <= TEST_TTL_SECONDS,
            `Expected TTL in (0, ${TEST_TTL_SECONDS}], got ${String(ttlSeconds)}`
        );

        // 4. Exercise the same atomic Lua EVAL pattern used by UpstashRateLimitStore
        const evalResult = await redis.eval(INCREMENT_SCRIPT, [testKey], [String(TEST_WINDOW_MS)]);
        assert(
            Array.isArray(evalResult) && evalResult.length >= 2 && Number(evalResult[0]) === 3 && Number(evalResult[1]) > 0,
            'Expected atomic EVAL increment to return [3, positivePttl]'
        );

        console.log('UPSTASH_LIVE_PASS: SET, GET, INCR, TTL, and atomic EVAL verified.');
    } catch (err) {
        console.error('UPSTASH_LIVE_FAIL:', sanitizeError(err, config));
        process.exitCode = 1;
    } finally {
        try {
            await redis.del(testKey);
            cleanupOk = true;
            console.log('UPSTASH_LIVE_CLEANUP_PASS: Test key deleted.');
        } catch (cleanupErr) {
            console.error('UPSTASH_LIVE_CLEANUP_FAIL:', sanitizeError(cleanupErr, config));
            process.exitCode = 1;
        }
        if (!cleanupOk) {
            process.exitCode = 1;
        }
    }
}

main().catch((err) => {
    console.error('UPSTASH_LIVE_FAIL:', sanitizeError(err, null));
    process.exit(1);
});
