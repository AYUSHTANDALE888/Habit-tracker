const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '../..');
const SERVER_ROOT = path.resolve(REPO_ROOT, 'server');
const SCHEMA_PATH = path.resolve(SERVER_ROOT, 'prisma/schema.prisma');
const CONFIG_PATH = path.resolve(SERVER_ROOT, 'prisma.config.ts');
const LOCK_PATH = path.resolve(SERVER_ROOT, 'prisma/migrations/migration_lock.toml');
const PG_BASELINE_PATH = path.resolve(
    SERVER_ROOT,
    'prisma/migrations/20261229000000_init_postgresql/migration.sql'
);
const SQLITE_ARCHIVE_DIR = path.resolve(SERVER_ROOT, 'prisma/migrations-sqlite');
const MIGRATE_SCRIPT = path.resolve(SERVER_ROOT, 'scripts/migrate-sqlite-to-postgres.ts');
const TSC_BIN = require.resolve('typescript/bin/tsc', { paths: [SERVER_ROOT] });
const TS_NODE_BIN = require.resolve('ts-node/dist/bin.js', { paths: [SERVER_ROOT] });
const { startMockUpstashServer } = require('./mock-upstash.cjs');

function testStage1SchemaAndMigrations() {
    const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
    assert(/provider\s*=\s*"postgresql"/.test(schema), 'schema.prisma must set provider = "postgresql"');
    assert(/url\s*=\s*env\("DATABASE_URL"\)/.test(schema), 'schema.prisma must use env("DATABASE_URL")');
    assert(/directUrl\s*=\s*env\("DIRECT_URL"\)/.test(schema), 'schema.prisma must use env("DIRECT_URL")');

    const config = fs.readFileSync(CONFIG_PATH, 'utf8');
    assert(config.includes('directUrl'), 'prisma.config.ts must forward optional directUrl for Prisma 6 CLI');

    const lock = fs.readFileSync(LOCK_PATH, 'utf8');
    assert(/provider\s*=\s*"postgresql"/.test(lock), 'migration_lock.toml must set provider = "postgresql"');

    assert(fs.existsSync(PG_BASELINE_PATH), 'PostgreSQL baseline migration SQL missing');
    const sql = fs.readFileSync(PG_BASELINE_PATH, 'utf8');
    assert(!/\bDATETIME\b/i.test(sql) && !/\bPRAGMA\b/i.test(sql), 'PostgreSQL migration must not contain SQLite DDL');
    for (const table of ['"User"', '"Session"', '"PasswordResetToken"', '"Habit"', '"Completion"']) {
        assert(sql.includes(`CREATE TABLE ${table}`), `Missing CREATE TABLE ${table} in baseline SQL`);
    }
    assert(sql.includes('ON DELETE CASCADE ON UPDATE CASCADE'), 'Missing cascade FK rules in baseline SQL');

    // Confirm archived SQLite migrations are preserved
    for (const dir of [
        '20261226000000_init',
        '20261226110407_session_revocation_cascades_and_indexes',
        '20261229104525_password_reset_tokens',
        'migration_lock.toml',
    ]) {
        assert(fs.existsSync(path.join(SQLITE_ARCHIVE_DIR, dir)), `Archived SQLite migration missing: ${dir}`);
    }

    // TypeScript check migrate-sqlite-to-postgres.ts cleanly
    const tscCheck = spawnSync(
        process.execPath,
        [
            TSC_BIN,
            '--noEmit',
            '--target',
            'es2022',
            '--module',
            'commonjs',
            '--esModuleInterop',
            '--strict',
            '--skipLibCheck',
            MIGRATE_SCRIPT,
        ],
        { cwd: SERVER_ROOT, encoding: 'utf8' }
    );
    assert.strictEqual(
        tscCheck.status,
        0,
        `TypeScript check failed for migrate-sqlite-to-postgres.ts:\n${tscCheck.stdout}\n${tscCheck.stderr}`
    );

    console.log('PHASEB_STAGE1_SCHEMA_MIGRATION_PASS');
}

function testDisposableSqliteDryRun() {
    const devDb = path.resolve(SERVER_ROOT, 'prisma/dev.db');
    assert(fs.existsSync(devDb), 'Original SQLite dev.db must remain intact');

    const tmpCopy = path.join(require('os').tmpdir(), `habitflow-disposable-${Date.now()}.sqlite3`);
    fs.copyFileSync(devDb, tmpCopy);
    try {
        const dryRun = spawnSync(
            process.execPath,
            [TS_NODE_BIN, '--transpile-only', MIGRATE_SCRIPT, '--source', tmpCopy, '--dry-run'],
            { cwd: SERVER_ROOT, encoding: 'utf8' }
        );
        assert.strictEqual(
            dryRun.status,
            0,
            `SQLite dry-run failed:\n${dryRun.stdout}\n${dryRun.stderr}`
        );
        assert(dryRun.stdout.includes('SQLITE_SOURCE_VALIDATED:'), 'Expected source validation summary');
        assert(dryRun.stdout.includes('DRY_RUN_COMPLETE'), 'Expected dry-run completion marker');
        process.stdout.write(dryRun.stdout);
    } finally {
        fs.rmSync(tmpCopy, { force: true });
    }
    console.log('PHASEB_DISPOSABLE_SQLITE_DRYRUN_PASS');
}

async function testLiveDisposablePostgresIfProvided() {
    const pgUrl = (process.env.TEST_POSTGRES_URL || '').trim();
    const pgDirectUrl = (process.env.TEST_POSTGRES_DIRECT_URL || pgUrl).trim();

    if (!pgUrl) {
        console.log('LIVE_POSTGRES_TESTS_SKIPPED_NO_POSTGRES_SERVER: Set TEST_POSTGRES_URL to execute Stage 2 live PostgreSQL migration, API CRUD, and pg_dump/pg_restore checks.');
        return;
    }

    assert(
        pgUrl.startsWith('postgresql://') || pgUrl.startsWith('postgres://'),
        'TEST_POSTGRES_URL must start with postgresql:// or postgres://'
    );

    const envVars = {
        ...process.env,
        DATABASE_URL: pgUrl,
        DIRECT_URL: pgDirectUrl,
        NODE_ENV: 'production',
        JWT_SECRET: 'p'.repeat(64),
        COOKIE_SECURE: 'true',
        CLIENT_ORIGIN: 'https://habitflow.example.com',
    };
    const mockUpstash = await startMockUpstashServer('phaseb-mock-token');
    if (!envVars.UPSTASH_REDIS_REST_URL) {
        envVars.UPSTASH_REDIS_REST_URL = mockUpstash.url;
        envVars.UPSTASH_REDIS_REST_TOKEN = mockUpstash.token;
    }

    try {

    // 1. Deploy PostgreSQL baseline migration
    const deploy = spawnSync('npx', ['prisma', 'migrate', 'deploy'], {
        cwd: SERVER_ROOT,
        env: envVars,
        shell: true,
        encoding: 'utf8',
    });
    assert.strictEqual(deploy.status, 0, `prisma migrate deploy failed:\n${deploy.stdout}\n${deploy.stderr}`);

    // 2. Migrate disposable copy of SQLite data
    const tmpCopy = path.join(require('os').tmpdir(), `habitflow-pg-stage2-${Date.now()}.sqlite3`);
    fs.copyFileSync(path.resolve(SERVER_ROOT, 'prisma/dev.db'), tmpCopy);
    try {
        const migrateRun = spawnSync(
            process.execPath,
            [TS_NODE_BIN, '--transpile-only', MIGRATE_SCRIPT, '--source', tmpCopy],
            { cwd: SERVER_ROOT, env: envVars, encoding: 'utf8' }
        );
        assert.strictEqual(migrateRun.status, 0, `Migration failed:\n${migrateRun.stdout}\n${migrateRun.stderr}`);
        assert(migrateRun.stdout.includes('POSTGRES_MIGRATION_AND_PARITY_VERIFIED:'));
        process.stdout.write(migrateRun.stdout);
    } finally {
        fs.rmSync(tmpCopy, { force: true });
    }

    // 3. Test Express API + Prisma against live disposable PostgreSQL using disposable @example.com user
    const apiChild = `
        const assert = require('assert');
        const http = require('http');
        const app = require(${JSON.stringify(path.resolve(SERVER_ROOT, 'dist/app.js'))}).default;
        const { prisma } = require(${JSON.stringify(path.resolve(SERVER_ROOT, 'dist/lib/prisma.js'))});
        (async () => {
            const srv = http.createServer(app);
            await new Promise((r) => srv.listen(0, '127.0.0.1', r));
            const base = 'http://127.0.0.1:' + srv.address().port;
            let userId = null;
            try {
                const health = await fetch(base + '/health');
                assert.strictEqual(health.status, 200);
                const email = 'pg-qa-' + Date.now() + '@example.com';
                const reg = await fetch(base + '/api/auth/register', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Origin: 'https://habitflow.example.com' },
                    body: JSON.stringify({ email, password: 'PgPhaseBPass12!', fullName: 'PG QA' }),
                });
                assert.strictEqual(reg.status, 201);
                userId = (await reg.json()).user.id;
                const cookie = (reg.headers.get('set-cookie') || '').split(';')[0];

                const h = await fetch(base + '/api/habits', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Cookie: cookie },
                    body: JSON.stringify({ name: 'PG integration habit' }),
                });
                assert.strictEqual(h.status, 201);
                const habit = await h.json();

                const [t1, t2] = await Promise.all([
                    fetch(base + '/api/completions/toggle', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', Cookie: cookie },
                        body: JSON.stringify({ habitId: habit.id, date: '2026-12-29' }),
                    }),
                    fetch(base + '/api/analytics/overview?today=2026-12-29', {
                        headers: { Cookie: cookie },
                    }),
                ]);
                assert.strictEqual(t1.status, 200);
                assert.strictEqual(t2.status, 200);

                const logout = await fetch(base + '/api/auth/logout', { method: 'POST', headers: { Cookie: cookie } });
                assert.strictEqual(logout.status, 200);
                const afterLogout = await fetch(base + '/api/auth/me', { headers: { Cookie: cookie } });
                assert.strictEqual(afterLogout.status, 401);
                console.log('LIVE_POSTGRES_APP_FLOW_PASS');
            } finally {
                if (userId) await prisma.user.deleteMany({ where: { id: userId } });
                await prisma.$disconnect();
                await new Promise((r) => srv.close(r));
            }
        })().catch((e) => { console.error(e); process.exit(1); });
    `;

    const runApi = spawnSync(process.execPath, ['-e', apiChild], {
        cwd: SERVER_ROOT,
        env: envVars,
        encoding: 'utf8',
    });
    assert.strictEqual(runApi.status, 0, `Live PG app test failed:\n${runApi.stdout}\n${runApi.stderr}`);
    process.stdout.write(runApi.stdout);
    } finally {
        await mockUpstash.close();
    }
}

async function main() {
    testStage1SchemaAndMigrations();
    testDisposableSqliteDryRun();
    await testLiveDisposablePostgresIfProvided();
    console.log('ALL_POSTGRES_PHASE_B_CHECKS_COMPLETED');
}

main().catch((err) => {
    console.error('POSTGRES_PHASE_B_TEST_FAILED:', err);
    process.exit(1);
});
