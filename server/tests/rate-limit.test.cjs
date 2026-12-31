const assert = require('assert');
const http = require('http');
const path = require('path');
const { spawnSync } = require('child_process');
const { startMockUpstashServer } = require('./mock-upstash.cjs');

const SERVER_ROOT = path.resolve(__dirname, '..');
const ENV_JS = path.resolve(SERVER_ROOT, 'dist/config/env.js');
const APP_JS = path.resolve(SERVER_ROOT, 'dist/app.js');

function evalConfigInFreshNode(overrides) {
    const env = { ...process.env };
    for (const [k, v] of Object.entries(overrides)) {
        if (v === undefined) delete env[k];
        else env[k] = v;
    }
    const code = `
        const envMod = require(${JSON.stringify(ENV_JS)});
        try {
            const cfg = envMod.getUpstashRedisConfig();
            console.log(JSON.stringify({ ok: true, hasConfig: Boolean(cfg) }));
        } catch (err) {
            console.log(JSON.stringify({ ok: false, error: err.message }));
        }
    `;
    const res = spawnSync(process.execPath, ['-e', code], { env, encoding: 'utf8' });
    const lines = res.stdout.trim().split(/\r?\n/);
    return JSON.parse(lines[lines.length - 1]);
}

function testStartupCredentialGuards() {
    const dummySecret = 's'.repeat(64);
    const dummyToken = 'secret-upstash-token-should-never-appear-in-errors';

    // Production missing both / URL / token must fail closed
    const missingBoth = evalConfigInFreshNode({
        NODE_ENV: 'production',
        JWT_SECRET: dummySecret,
        UPSTASH_REDIS_REST_URL: undefined,
        UPSTASH_REDIS_REST_TOKEN: undefined,
    });
    assert.strictEqual(missingBoth.ok, false);

    const missingToken = evalConfigInFreshNode({
        NODE_ENV: 'production',
        JWT_SECRET: dummySecret,
        UPSTASH_REDIS_REST_URL: 'https://example.upstash.io',
        UPSTASH_REDIS_REST_TOKEN: '',
    });
    assert.strictEqual(missingToken.ok, false);

    const missingUrl = evalConfigInFreshNode({
        NODE_ENV: 'production',
        JWT_SECRET: dummySecret,
        UPSTASH_REDIS_REST_URL: '',
        UPSTASH_REDIS_REST_TOKEN: dummyToken,
    });
    assert.strictEqual(missingUrl.ok, false);
    assert(!missingUrl.error.includes(dummyToken), 'Error must never leak token');

    // Remote plaintext http:// must be rejected
    const remoteHttp = evalConfigInFreshNode({
        NODE_ENV: 'production',
        JWT_SECRET: dummySecret,
        UPSTASH_REDIS_REST_URL: 'http://remote.example.com',
        UPSTASH_REDIS_REST_TOKEN: dummyToken,
    });
    assert.strictEqual(remoteHttp.ok, false);
    assert(!remoteHttp.error.includes(dummyToken), 'Error must never leak token');

    // Explicit development with both absent uses MemoryStore (returns null)
    const devMemory = evalConfigInFreshNode({
        NODE_ENV: 'development',
        UPSTASH_REDIS_REST_URL: undefined,
        UPSTASH_REDIS_REST_TOKEN: undefined,
    });
    assert.strictEqual(devMemory.ok, true);
    assert.strictEqual(devMemory.hasConfig, false);

    // Explicit development with only one set fails fast
    const devPartial = evalConfigInFreshNode({
        NODE_ENV: 'development',
        UPSTASH_REDIS_REST_URL: 'https://example.upstash.io',
        UPSTASH_REDIS_REST_TOKEN: '',
    });
    assert.strictEqual(devPartial.ok, false);

    // Production with valid HTTPS URL + token succeeds
    const prodValid = evalConfigInFreshNode({
        NODE_ENV: 'production',
        JWT_SECRET: dummySecret,
        UPSTASH_REDIS_REST_URL: 'https://example.upstash.io',
        UPSTASH_REDIS_REST_TOKEN: dummyToken,
    });
    assert.strictEqual(prodValid.ok, true);
    assert.strictEqual(prodValid.hasConfig, true);

    console.log('RATE_LIMIT_STARTUP_GUARDS_PASS');
}

async function testSharedUpstashStoreThresholdsNamespacesAndOutage() {
    const mock = await startMockUpstashServer('test-token-value-never-log');
    try {
        // Test production startup failure when importing app without Upstash env vars
        const failBoot = spawnSync(
            process.execPath,
            ['-e', `require(${JSON.stringify(APP_JS)});`],
            {
                env: {
                    ...process.env,
                    NODE_ENV: 'production',
                    JWT_SECRET: 'z'.repeat(64),
                    DATABASE_URL: 'postgresql://postgres:postgres@127.0.0.1:5432/habitflow_test?sslmode=disable',
                    UPSTASH_REDIS_REST_URL: '',
                    UPSTASH_REDIS_REST_TOKEN: '',
                },
                encoding: 'utf8',
            }
        );
        assert.notStrictEqual(failBoot.status, 0, 'Production app must fail closed without Upstash credentials');

        // Start Express app against mock Upstash in NODE_ENV=production
        process.env.NODE_ENV = 'production';
        process.env.JWT_SECRET = 'r'.repeat(64);
        process.env.DATABASE_URL = 'postgresql://postgres:postgres@127.0.0.1:5432/habitflow_test?sslmode=disable';
        process.env.CLIENT_ORIGIN = 'https://habitflow.example.com';
        process.env.UPSTASH_REDIS_REST_URL = mock.url;
        process.env.UPSTASH_REDIS_REST_TOKEN = mock.token;

        const app = require(APP_JS).default;
        const srv = http.createServer(app);
        await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
        const base = `http://127.0.0.1:${srv.address().port}`;

        try {
            // 1. Login limiter: 15 allowed (bad JSON triggers 400 after limiter runs without hitting DB), 16th -> 429
            for (let i = 1; i <= 15; i += 1) {
                const res = await fetch(`${base}/api/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email: 'not-an-email', password: '' }),
                });
                assert.strictEqual(res.status, 400, `Login attempt ${i} should pass limiter and fail validation`);
                assert(res.headers.get('ratelimit'), 'Missing draft-7 RateLimit header');
                assert(res.headers.get('ratelimit-policy'), 'Missing draft-7 RateLimit-Policy header');
                assert.strictEqual(res.headers.get('x-ratelimit-limit'), null, 'Legacy headers must remain disabled');
            }
            const login429 = await fetch(`${base}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: 'not-an-email', password: '' }),
            });
            assert.strictEqual(login429.status, 429);
            assert.deepStrictEqual(await login429.json(), {
                error: 'Too many sign-in attempts. Please wait 15 minutes and try again.',
            });

            // 2. Namespace isolation: register limiter still allows 10 requests even while login is blocked
            for (let i = 1; i <= 10; i += 1) {
                const res = await fetch(`${base}/api/auth/register`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email: 'invalid', password: '123' }),
                });
                assert.strictEqual(res.status, 400, `Register attempt ${i} must not share login counter`);
            }
            const register429 = await fetch(`${base}/api/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: 'invalid', password: '123' }),
            });
            assert.strictEqual(register429.status, 429);
            assert.deepStrictEqual(await register429.json(), {
                error: 'Too many registration attempts. Please try again later.',
            });

            // 3. Password change limiter (runs before authenticateToken -> 401 without cookie, 11th -> 429)
            for (let i = 1; i <= 10; i += 1) {
                const res = await fetch(`${base}/api/auth/password`, { method: 'PUT' });
                assert.strictEqual(res.status, 401, `Password attempt ${i} should reach auth middleware`);
            }
            const pw429 = await fetch(`${base}/api/auth/password`, { method: 'PUT' });
            assert.strictEqual(pw429.status, 429);
            assert.deepStrictEqual(await pw429.json(), {
                error: 'Too many password update attempts. Please wait and try again.',
            });

            // 4. Reset password limiter (10 allowed -> 400 malformed token, 11th -> 429)
            for (let i = 1; i <= 10; i += 1) {
                const res = await fetch(`${base}/api/auth/reset-password`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ token: 'bad' }),
                });
                assert.strictEqual(res.status, 400, `Reset attempt ${i} should pass limiter`);
            }
            const reset429 = await fetch(`${base}/api/auth/reset-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token: 'bad' }),
            });
            assert.strictEqual(reset429.status, 429);
            assert.deepStrictEqual(await reset429.json(), {
                error: 'Too many password reset attempts. Please wait 15 minutes and try again.',
            });

            // Verify all 4 isolated Upstash key prefixes exist
            const keys = mock.getKeys();
            assert(keys.some((k) => k.startsWith('rl:auth:login:')), 'Missing login namespace key');
            assert(keys.some((k) => k.startsWith('rl:auth:register:')), 'Missing register namespace key');
            assert(keys.some((k) => k.startsWith('rl:auth:password:')), 'Missing password namespace key');
            assert(keys.some((k) => k.startsWith('rl:auth:reset-password:')), 'Missing reset-password namespace key');
            console.log('RATE_LIMIT_SHARED_STORE_THRESHOLDS_NAMESPACES_PASS');

            // 5. Redis outage must fail closed with HTTP 503 and never expose URL/token
            mock.setFailMode(true);
            const outageRes = await fetch(`${base}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: 'not-an-email', password: '' }),
            });
            assert.strictEqual(outageRes.status, 503);
            const outageBody = await outageRes.json();
            assert.deepStrictEqual(outageBody, {
                error: 'Rate limiting service temporarily unavailable. Please try again.',
            });
            assert(!JSON.stringify(outageBody).includes(mock.token), 'Outage body must never leak token');
            assert(!JSON.stringify(outageBody).includes(mock.url), 'Outage body must never leak Redis URL');
            console.log('RATE_LIMIT_OUTAGE_FAIL_CLOSED_PASS');
        } finally {
            await new Promise((resolve) => srv.close(resolve));
        }
    } finally {
        await mock.close();
    }
}

async function main() {
    testStartupCredentialGuards();
    await testSharedUpstashStoreThresholdsNamespacesAndOutage();
    console.log('ALL_UPSTASH_RATE_LIMIT_TESTS_PASSED');
}

main().catch((err) => {
    console.error('RATE_LIMIT_TEST_FAILED:', err);
    process.exit(1);
});
