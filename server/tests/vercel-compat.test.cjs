const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '../..');
const SERVER_ROOT = path.resolve(REPO_ROOT, 'server');
const API_ENTRY = path.resolve(REPO_ROOT, 'api/index.ts');
const VERCEL_JSON = path.resolve(REPO_ROOT, 'vercel.json');
const SCHEMA_PATH = path.resolve(SERVER_ROOT, 'prisma/schema.prisma');
const PRISMA_CLIENT_PKG = require.resolve('@prisma/client', { paths: [SERVER_ROOT] });
const TS_NODE_PKG = require.resolve('ts-node', { paths: [SERVER_ROOT] });
const TSC_BIN = require.resolve('typescript/bin/tsc', { paths: [SERVER_ROOT] });
const { startMockUpstashServer } = require('./mock-upstash.cjs');

const { PrismaClient } = require(PRISMA_CLIENT_PKG);

function getSchemaProvider() {
    const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
    const match = schema.match(/provider\s*=\s*"([^"]+)"/g) || [];
    const datasourceMatch = schema.match(/datasource\s+db\s*\{[\s\S]*?provider\s*=\s*"([^"]+)"/);
    return datasourceMatch ? datasourceMatch[1] : match.length > 0 ? match[match.length - 1] : '';
}

function resolveDatabaseUrl() {
    const provider = getSchemaProvider();
    const envUrl = (process.env.DATABASE_URL || '').trim();

    if (provider === 'postgresql') {
        if (envUrl.startsWith('postgresql://') || envUrl.startsWith('postgres://')) {
            return { provider, dbUrl: envUrl };
        }
        return {
            provider,
            dbUrl: null,
            skipReason:
                'schema.prisma uses provider="postgresql" and process.env.DATABASE_URL is not set to a postgresql:// URL',
        };
    }

    if (provider === 'sqlite') {
        if (envUrl.startsWith('file:')) {
            return { provider, dbUrl: envUrl };
        }
        return {
            provider,
            dbUrl: `file:${path.join(SERVER_ROOT, 'prisma/dev.db').replace(/\\/g, '/')}`,
        };
    }

    return {
        provider,
        dbUrl: envUrl || null,
        skipReason: `Unsupported datasource provider: ${provider || 'unknown'}`,
    };
}

function simulateVercelRewrite(rewrites, requestPath) {
    for (const rule of rewrites) {
        const pattern = new RegExp(`^${rule.source}$`);
        if (pattern.test(requestPath)) {
            return rule.destination;
        }
    }
    return null;
}

function testVercelConfigAndRewrites() {
    assert(fs.existsSync(VERCEL_JSON), 'Missing root vercel.json');
    const config = JSON.parse(fs.readFileSync(VERCEL_JSON, 'utf8'));

    assert.strictEqual(config.outputDirectory, 'client/dist');
    assert(
        typeof config.buildCommand === 'string' &&
            config.buildCommand.includes('prisma generate') &&
            config.buildCommand.includes('npm run build --prefix client'),
        'buildCommand must run prisma generate and build client'
    );
    assert(config.functions && config.functions['api/index.ts'], 'functions["api/index.ts"] missing');
    assert.strictEqual(config.functions['api/index.ts'].includeFiles, 'server/prisma/schema.prisma');
    assert(Array.isArray(config.rewrites) && config.rewrites.length >= 3, 'Expected API, health, and SPA rewrites');

    const apiPaths = ['/api/auth/login', '/api/auth/me', '/api/habits', '/api/completions/toggle', '/api/analytics/overview'];
    for (const p of apiPaths) {
        assert.strictEqual(simulateVercelRewrite(config.rewrites, p), '/api/index.ts', `Expected ${p} -> /api/index.ts`);
    }
    assert.strictEqual(simulateVercelRewrite(config.rewrites, '/health'), '/api/index.ts', 'Expected /health -> /api/index.ts');

    const staticFiles = ['/assets/index-123.js', '/favicon.svg', '/robots.txt'];
    for (const p of staticFiles) {
        assert.strictEqual(simulateVercelRewrite(config.rewrites, p), null, `Static asset ${p} must not rewrite to SPA fallback`);
    }
    assert.strictEqual(simulateVercelRewrite(config.rewrites, '/api'), null, 'Bare /api must not rewrite to index.html');

    const spaRoutes = ['/', '/login', '/register', '/habits', '/habits/abc-123', '/stats', '/board', '/profile', '/settings', '/reset-password', '/privacy', '/terms', '/does-not-exist'];
    for (const p of spaRoutes) {
        assert.strictEqual(simulateVercelRewrite(config.rewrites, p), '/index.html', `SPA route ${p} must rewrite to /index.html`);
    }

    console.log('VERCEL_JSON_AND_REWRITES_PASS');
}

function testApiEntrySourceAndTypes() {
    assert(fs.existsSync(API_ENTRY), 'Missing api/index.ts');
    const source = fs.readFileSync(API_ENTRY, 'utf8');
    const codeOnly = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert(!/\bapp\.listen\s*\(/.test(codeOnly), 'api/index.ts must not call app.listen()');
    assert(/export\s+default\s+app\b/.test(codeOnly), 'api/index.ts must export default app');

    const typeCheck = spawnSync(
        process.execPath,
        [
            TSC_BIN,
            '--noEmit',
            '--target',
            'es2016',
            '--module',
            'commonjs',
            '--esModuleInterop',
            '--strict',
            '--skipLibCheck',
            API_ENTRY,
        ],
        { cwd: SERVER_ROOT, encoding: 'utf8' }
    );
    assert.strictEqual(
        typeCheck.status,
        0,
        `TypeScript check failed for api/index.ts:\n${typeCheck.stdout}\n${typeCheck.stderr}`
    );

    console.log('API_ENTRY_TYPECHECK_PASS');
}

function testClientSameOriginBundle() {
    const distDir = path.resolve(REPO_ROOT, 'client/dist');
    const assetsDir = path.resolve(distDir, 'assets');
    assert(fs.existsSync(path.join(distDir, 'index.html')), 'Missing client/dist/index.html');
    assert(fs.existsSync(path.join(distDir, 'favicon.svg')), 'Missing client/dist/favicon.svg');
    assert(fs.existsSync(path.join(distDir, 'robots.txt')), 'Missing client/dist/robots.txt');

    const jsFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.js'));
    assert(jsFiles.length > 0, 'Missing built client JS bundles');

    let combined = '';
    for (const file of jsFiles) {
        combined += fs.readFileSync(path.join(assetsDir, file), 'utf8');
    }
    assert(!combined.includes('http://127.0.0.1:3000'), 'Client bundle must not hardcode 127.0.0.1:3000');
    assert(!combined.includes('http://localhost:3000'), 'Client bundle must not hardcode localhost:3000');
    assert(combined.includes('/api'), 'Client bundle must use relative /api baseURL');

    console.log('CLIENT_SAME_ORIGIN_BUNDLE_PASS');
}

function redactUrls(text) {
    return String(text || '').replace(/postgres(?:ql)?:\/\/\S+/gi, '[REDACTED_URL]');
}

async function readDbCounts(dbUrl) {
    const client = new PrismaClient({ datasources: { db: { url: dbUrl } } });
    try {
        return {
            users: await client.user.count(),
            habits: await client.habit.count(),
            completions: await client.completion.count(),
            sessions: await client.session.count(),
            resetTokens: await client.passwordResetToken.count(),
        };
    } finally {
        await client.$disconnect();
    }
}

async function testServerlessHandlerInFreshProcess() {
    const { dbUrl, skipReason } = resolveDatabaseUrl();
    if (!dbUrl) {
        console.log(`SERVERLESS_DB_HANDLER_SKIPPED: ${skipReason}`);
        return;
    }

    // 1. Read pre-test database counts and disconnect cleanly before blocking spawnSync
    const preCounts = await readDbCounts(dbUrl);
    const mockUpstash = await startMockUpstashServer('vercel-compat-mock-token');

    try {
        const script = `
            const assert = require('assert');
            const http = require('http');

            // Ensure importing api/index.ts never calls listen() on its own
            const origListen = http.Server.prototype.listen;
            let unexpectedListen = false;
            http.Server.prototype.listen = function () {
                if (!global.__ALLOW_TEST_LISTEN) {
                    unexpectedListen = true;
                }
                return origListen.apply(this, arguments);
            };

            require(${JSON.stringify(TS_NODE_PKG)}).register({
                project: ${JSON.stringify(path.join(SERVER_ROOT, 'tsconfig.json'))},
                transpileOnly: true
            });

            const mod1 = require(${JSON.stringify(API_ENTRY)});
            const mod2 = require(${JSON.stringify(API_ENTRY)});
            const handler = mod1.default;
            assert.strictEqual(typeof handler, 'function', 'Default export must be callable Express app');
            assert.strictEqual(mod1.default, mod2.default, 'Repeated imports must return the exact same app singleton');
            assert.strictEqual(unexpectedListen, false, 'Serverless entry import must not trigger app.listen()');

            const { prisma } = require(${JSON.stringify(path.join(SERVER_ROOT, 'src/lib/prisma.ts'))});
            assert.strictEqual(prisma, globalThis.prisma, 'PrismaClient singleton must be cached on globalThis in production');

            (async () => {
                global.__ALLOW_TEST_LISTEN = true;
                const server = http.createServer(handler);
                await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
                const base = 'http://127.0.0.1:' + server.address().port;
                let createdUserId = null;

                try {
                    // 1. Health endpoint (single bounded retry for transient cold-start connectivity)
                    let health = await fetch(base + '/health');
                    if (health.status !== 200) {
                        await new Promise((resolve) => setTimeout(resolve, 1500));
                        health = await fetch(base + '/health');
                    }
                    assert.strictEqual(health.status, 200);
                    assert.deepStrictEqual(await health.json(), { status: 'ok', database: 'connected' });

                    // 2. Same-origin / preview / untrusted Origin CORS checks
                    const prodCors = await fetch(base + '/health', {
                        headers: { Origin: 'https://habitflow.example.com' }
                    });
                    assert.strictEqual(prodCors.status, 200);
                    assert.strictEqual(prodCors.headers.get('access-control-allow-origin'), 'https://habitflow.example.com');
                    assert.strictEqual(prodCors.headers.get('access-control-allow-credentials'), 'true');

                    const previewCors = await fetch(base + '/health', {
                        headers: { Origin: 'https://habitflow-preview-123.vercel.app' }
                    });
                    assert.strictEqual(previewCors.status, 200);
                    assert.strictEqual(previewCors.headers.get('access-control-allow-origin'), 'https://habitflow-preview-123.vercel.app');

                    const badCors = await fetch(base + '/health', {
                        headers: { Origin: 'https://evil.example.com' }
                    });
                    assert.strictEqual(badCors.status, 403);
                    assert.deepStrictEqual(await badCors.json(), { error: 'Origin not allowed' });

                    // 3. Full authenticated CRUD + cookie flag verification through serverless handler
                    const email = 'qa-vercel-' + Date.now() + '@example.com';
                    const reg = await fetch(base + '/api/auth/register', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            Origin: 'https://habitflow-preview-123.vercel.app'
                        },
                        body: JSON.stringify({ email, password: 'VercelPhaseAPass12!', fullName: 'Vercel Compat QA' })
                    });
                    assert.strictEqual(reg.status, 201);
                    const regBody = await reg.json();
                    createdUserId = regBody.user.id;

                    const setCookie = reg.headers.get('set-cookie') || '';
                    assert(setCookie.includes('HttpOnly'), 'Missing HttpOnly flag');
                    assert(setCookie.includes('Secure'), 'Missing Secure flag in production');
                    assert(setCookie.includes('SameSite=Lax'), 'Missing SameSite=Lax flag');
                    assert(setCookie.includes('Path=/'), 'Missing Path=/ flag');
                    const cookiePair = setCookie.split(';')[0];

                    const me = await fetch(base + '/api/auth/me', { headers: { Cookie: cookiePair } });
                    assert.strictEqual(me.status, 200);

                    const habitRes = await fetch(base + '/api/habits', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', Cookie: cookiePair },
                        body: JSON.stringify({ name: 'Serverless smoke habit' })
                    });
                    assert.strictEqual(habitRes.status, 201);
                    const habitBody = await habitRes.json();

                    const toggleRes = await fetch(base + '/api/completions/toggle', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', Cookie: cookiePair },
                        body: JSON.stringify({ habitId: habitBody.id, date: '2026-12-29' })
                    });
                    assert.strictEqual(toggleRes.status, 200);

                    const analyticsRes = await fetch(base + '/api/analytics/overview?today=2026-12-29', {
                        headers: { Cookie: cookiePair }
                    });
                    assert.strictEqual(analyticsRes.status, 200);

                    const logoutRes = await fetch(base + '/api/auth/logout', {
                        method: 'POST',
                        headers: { Cookie: cookiePair }
                    });
                    assert.strictEqual(logoutRes.status, 200);

                    const afterLogout = await fetch(base + '/api/auth/me', { headers: { Cookie: cookiePair } });
                    assert.strictEqual(afterLogout.status, 401);

                    console.log('SERVERLESS_HANDLER_FLOW_PASS');
                } finally {
                    if (createdUserId) {
                        await prisma.user.deleteMany({ where: { id: createdUserId } });
                    }
                    await prisma.$disconnect();
                    await new Promise((resolve) => server.close(resolve));
                }
            })().catch((err) => {
                console.error(String(err && err.stack ? err.stack : err).replace(/postgres(?:ql)?:\\/\\/\\S+/gi, '[REDACTED_URL]'));
                process.exit(1);
            });
        `;

        const childEnv = {
            ...process.env,
            NODE_ENV: 'production',
            JWT_SECRET: 'v'.repeat(64),
            COOKIE_SECURE: 'true',
            CLIENT_ORIGIN: 'https://habitflow.example.com',
            VERCEL: '1',
            VERCEL_ENV: 'preview',
            VERCEL_URL: 'habitflow-preview-123.vercel.app',
            DATABASE_URL: dbUrl,
            UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL || mockUpstash.url,
            UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN || mockUpstash.token,
        };

        const run = spawnSync(process.execPath, ['-e', script], {
            cwd: REPO_ROOT,
            env: childEnv,
            encoding: 'utf8',
        });
        assert.strictEqual(
            run.status,
            0,
            `Serverless handler child verification failed:\nSTDOUT:\n${redactUrls(run.stdout)}\nSTDERR:\n${redactUrls(run.stderr)}`
        );
        process.stdout.write(redactUrls(run.stdout));
    } finally {
        await mockUpstash.close();
        // 4. Open a fresh PrismaClient after child exits to verify post-test DB counts match preCounts
        const postCounts = await readDbCounts(dbUrl);
        assert.deepStrictEqual(postCounts, preCounts, 'Database counts changed after disposable test cleanup!');
        console.log('DB_COUNTS_UNCHANGED_PASS:', JSON.stringify(postCounts));
    }
}

async function main() {
    testVercelConfigAndRewrites();
    testApiEntrySourceAndTypes();
    testClientSameOriginBundle();
    await testServerlessHandlerInFreshProcess();
    console.log('ALL_VERCEL_PHASE_A_TESTS_PASSED');
}

main().catch((err) => {
    console.error('VERCEL_PHASE_A_TEST_FAILED:', err);
    process.exit(1);
});
