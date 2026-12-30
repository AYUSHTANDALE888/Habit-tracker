import '../src/config/env';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { PrismaClient } from '@prisma/client';

type SqliteRow = Record<string, unknown>;

interface UserRow {
    id: string;
    email: string;
    passwordHash: string;
    fullName: string | null;
    avatarUrl: string | null;
    createdAt: Date;
    updatedAt: Date;
    subscriptionTier: string;
    tokenVersion: number;
}

interface HabitRow {
    id: string;
    userId: string;
    name: string;
    icon: string | null;
    color: string | null;
    createdAt: Date;
    isActive: boolean;
}

interface CompletionRow {
    id: string;
    habitId: string;
    userId: string;
    completedAt: Date;
    date: Date;
}

interface SessionRow {
    id: string;
    userId: string;
    tokenVersion: number;
    expiresAt: Date;
    revokedAt: Date | null;
    createdAt: Date;
}

interface PasswordResetTokenRow {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    usedAt: Date | null;
    revokedAt: Date | null;
    createdAt: Date;
}

interface SnapshotData {
    users: UserRow[];
    habits: HabitRow[];
    completions: CompletionRow[];
    sessions: SessionRow[];
    passwordResetTokens: PasswordResetTokenRow[];
}

function parseSqliteDate(value: unknown, fieldName: string): Date {
    if (value instanceof Date) {
        if (Number.isNaN(value.getTime())) throw new Error(`Invalid Date in ${fieldName}`);
        return value;
    }
    if (typeof value === 'number' || typeof value === 'bigint') {
        const d = new Date(Number(value));
        if (Number.isNaN(d.getTime())) throw new Error(`Invalid numeric timestamp in ${fieldName}`);
        return d;
    }
    if (typeof value === 'string' && value.trim()) {
        const numeric = Number(value);
        const d = /^\d+$/.test(value.trim()) ? new Date(numeric) : new Date(value);
        if (Number.isNaN(d.getTime())) throw new Error(`Invalid string timestamp in ${fieldName}`);
        return d;
    }
    throw new Error(`Missing or unsupported timestamp in ${fieldName}`);
}

function parseNullableSqliteDate(value: unknown, fieldName: string): Date | null {
    if (value === null || value === undefined) return null;
    return parseSqliteDate(value, fieldName);
}

function parseSqliteBool(value: unknown, fieldName: string): boolean {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number' || typeof value === 'bigint') return Number(value) !== 0;
    if (value === 'true' || value === '1') return true;
    if (value === 'false' || value === '0') return false;
    throw new Error(`Unsupported boolean in ${fieldName}`);
}

function asString(value: unknown, fieldName: string): string {
    if (typeof value !== 'string') throw new Error(`Expected string for ${fieldName}`);
    return value;
}

function asNullableString(value: unknown, fieldName: string): string | null {
    if (value === null || value === undefined) return null;
    return asString(value, fieldName);
}

function asInt(value: unknown, fieldName: string): number {
    if (typeof value === 'number' && Number.isInteger(value)) return value;
    if (typeof value === 'bigint') return Number(value);
    throw new Error(`Expected integer for ${fieldName}`);
}

function tableExists(db: DatabaseSync, tableName: string): boolean {
    const row = db
        .prepare(`SELECT 1 AS found FROM sqlite_master WHERE type = 'table' AND name = ?`)
        .get(tableName) as { found?: number } | undefined;
    return Boolean(row?.found);
}

function readSqliteSnapshot(sqlitePath: string): SnapshotData {
    if (!fs.existsSync(sqlitePath)) {
        throw new Error(`SQLite source file does not exist: ${sqlitePath}`);
    }

    const db = new DatabaseSync(sqlitePath, { readOnly: true });
    try {
        const integrity = db.prepare('PRAGMA integrity_check').all() as Array<{ integrity_check?: string }>;
        if (integrity.length !== 1 || integrity[0]?.integrity_check !== 'ok') {
            throw new Error(`SQLite PRAGMA integrity_check failed: ${JSON.stringify(integrity)}`);
        }

        const fkViolations = db.prepare('PRAGMA foreign_key_check').all();
        if (fkViolations.length > 0) {
            throw new Error(`SQLite PRAGMA foreign_key_check found ${fkViolations.length} violations`);
        }

        for (const requiredTable of ['User', 'Habit', 'Completion', 'Session', 'PasswordResetToken']) {
            if (!tableExists(db, requiredTable)) {
                throw new Error(`Required SQLite table missing: ${requiredTable}`);
            }
        }

        const rawUsers = db.prepare('SELECT * FROM "User" ORDER BY "id" ASC').all() as SqliteRow[];
        const rawHabits = db.prepare('SELECT * FROM "Habit" ORDER BY "id" ASC').all() as SqliteRow[];
        const rawCompletions = db.prepare('SELECT * FROM "Completion" ORDER BY "id" ASC').all() as SqliteRow[];
        const rawSessions = db.prepare('SELECT * FROM "Session" ORDER BY "id" ASC').all() as SqliteRow[];
        const rawResetTokens = db
            .prepare('SELECT * FROM "PasswordResetToken" ORDER BY "id" ASC')
            .all() as SqliteRow[];

        const users: UserRow[] = rawUsers.map((r) => ({
            id: asString(r.id, 'User.id'),
            email: asString(r.email, 'User.email'),
            passwordHash: asString(r.passwordHash, 'User.passwordHash'),
            fullName: asNullableString(r.fullName, 'User.fullName'),
            avatarUrl: asNullableString(r.avatarUrl, 'User.avatarUrl'),
            createdAt: parseSqliteDate(r.createdAt, 'User.createdAt'),
            updatedAt: parseSqliteDate(r.updatedAt, 'User.updatedAt'),
            subscriptionTier: asString(r.subscriptionTier, 'User.subscriptionTier'),
            tokenVersion: asInt(r.tokenVersion, 'User.tokenVersion'),
        }));

        const habits: HabitRow[] = rawHabits.map((r) => ({
            id: asString(r.id, 'Habit.id'),
            userId: asString(r.userId, 'Habit.userId'),
            name: asString(r.name, 'Habit.name'),
            icon: asNullableString(r.icon, 'Habit.icon'),
            color: asNullableString(r.color, 'Habit.color'),
            createdAt: parseSqliteDate(r.createdAt, 'Habit.createdAt'),
            isActive: parseSqliteBool(r.isActive, 'Habit.isActive'),
        }));

        const completions: CompletionRow[] = rawCompletions.map((r) => {
            const parsedDate = parseSqliteDate(r.date, 'Completion.date');
            // Confirm date is UTC midnight aligned (normalize identically if sub-day offset exists)
            const utcMidnight = new Date(`${parsedDate.toISOString().slice(0, 10)}T00:00:00.000Z`);
            return {
                id: asString(r.id, 'Completion.id'),
                habitId: asString(r.habitId, 'Completion.habitId'),
                userId: asString(r.userId, 'Completion.userId'),
                completedAt: parseSqliteDate(r.completedAt, 'Completion.completedAt'),
                date: utcMidnight,
            };
        });

        const sessions: SessionRow[] = rawSessions.map((r) => ({
            id: asString(r.id, 'Session.id'),
            userId: asString(r.userId, 'Session.userId'),
            tokenVersion: asInt(r.tokenVersion, 'Session.tokenVersion'),
            expiresAt: parseSqliteDate(r.expiresAt, 'Session.expiresAt'),
            revokedAt: parseNullableSqliteDate(r.revokedAt, 'Session.revokedAt'),
            createdAt: parseSqliteDate(r.createdAt, 'Session.createdAt'),
        }));

        const passwordResetTokens: PasswordResetTokenRow[] = rawResetTokens.map((r) => ({
            id: asString(r.id, 'PasswordResetToken.id'),
            userId: asString(r.userId, 'PasswordResetToken.userId'),
            tokenHash: asString(r.tokenHash, 'PasswordResetToken.tokenHash'),
            expiresAt: parseSqliteDate(r.expiresAt, 'PasswordResetToken.expiresAt'),
            usedAt: parseNullableSqliteDate(r.usedAt, 'PasswordResetToken.usedAt'),
            revokedAt: parseNullableSqliteDate(r.revokedAt, 'PasswordResetToken.revokedAt'),
            createdAt: parseSqliteDate(r.createdAt, 'PasswordResetToken.createdAt'),
        }));

        validateSnapshotConstraints({ users, habits, completions, sessions, passwordResetTokens });
        return { users, habits, completions, sessions, passwordResetTokens };
    } finally {
        db.close();
    }
}

function validateSnapshotConstraints(data: SnapshotData): void {
    const userIds = new Set(data.users.map((u) => u.id));
    const emailSet = new Set<string>();
    for (const u of data.users) {
        const lower = u.email.toLowerCase();
        if (emailSet.has(lower)) {
            throw new Error(`Case-insensitive duplicate User.email detected for user ID ${u.id}`);
        }
        emailSet.add(lower);
    }

    const habitIds = new Set(data.habits.map((h) => h.id));
    for (const h of data.habits) {
        if (!userIds.has(h.userId)) {
            throw new Error(`Orphaned Habit ${h.id} references missing User ${h.userId}`);
        }
    }

    const completionKeys = new Set<string>();
    for (const c of data.completions) {
        if (!habitIds.has(c.habitId)) {
            throw new Error(`Orphaned Completion ${c.id} references missing Habit ${c.habitId}`);
        }
        if (!userIds.has(c.userId)) {
            throw new Error(`Orphaned Completion ${c.id} references missing User ${c.userId}`);
        }
        const uniqueKey = `${c.habitId}:${c.date.toISOString().slice(0, 10)}`;
        if (completionKeys.has(uniqueKey)) {
            throw new Error(`Duplicate (habitId, date) completion pair detected on ${c.id}`);
        }
        completionKeys.add(uniqueKey);
    }

    for (const s of data.sessions) {
        if (!userIds.has(s.userId)) {
            throw new Error(`Orphaned Session ${s.id} references missing User ${s.userId}`);
        }
    }

    const tokenHashes = new Set<string>();
    for (const t of data.passwordResetTokens) {
        if (!userIds.has(t.userId)) {
            throw new Error(`Orphaned PasswordResetToken ${t.id} references missing User ${t.userId}`);
        }
        if (tokenHashes.has(t.tokenHash)) {
            throw new Error(`Duplicate PasswordResetToken.tokenHash detected on ${t.id}`);
        }
        tokenHashes.add(t.tokenHash);
    }
}

function shaDigest(items: unknown[]): string {
    return crypto.createHash('sha256').update(JSON.stringify(items)).digest('hex');
}

function buildNonPiiDigests(data: SnapshotData) {
    return {
        users: shaDigest(
            [...data.users]
                .sort((a, b) => a.id.localeCompare(b.id))
                .map((u) => [u.id, u.subscriptionTier, u.tokenVersion, u.createdAt.toISOString(), u.updatedAt.toISOString()])
        ),
        habits: shaDigest(
            [...data.habits]
                .sort((a, b) => a.id.localeCompare(b.id))
                .map((h) => [h.id, h.userId, h.isActive, h.createdAt.toISOString()])
        ),
        completions: shaDigest(
            [...data.completions]
                .sort((a, b) => a.id.localeCompare(b.id))
                .map((c) => [c.id, c.habitId, c.userId, c.date.toISOString(), c.completedAt.toISOString()])
        ),
        sessions: shaDigest(
            [...data.sessions]
                .sort((a, b) => a.id.localeCompare(b.id))
                .map((s) => [s.id, s.userId, s.tokenVersion, s.expiresAt.toISOString(), s.revokedAt?.toISOString() ?? null])
        ),
        passwordResetTokens: shaDigest(
            [...data.passwordResetTokens]
                .sort((a, b) => a.id.localeCompare(b.id))
                .map((t) => [
                    t.id,
                    t.userId,
                    t.expiresAt.toISOString(),
                    t.usedAt?.toISOString() ?? null,
                    t.revokedAt?.toISOString() ?? null,
                ])
        ),
    };
}

function buildCounts(data: SnapshotData) {
    return {
        User: data.users.length,
        Habit: data.habits.length,
        Completion: data.completions.length,
        Session: data.sessions.length,
        PasswordResetToken: data.passwordResetTokens.length,
    };
}

async function readPostgresSnapshot(prisma: PrismaClient): Promise<SnapshotData> {
    const [users, habits, completions, sessions, passwordResetTokens] = await Promise.all([
        prisma.user.findMany({ orderBy: { id: 'asc' } }),
        prisma.habit.findMany({ orderBy: { id: 'asc' } }),
        prisma.completion.findMany({ orderBy: { id: 'asc' } }),
        prisma.session.findMany({ orderBy: { id: 'asc' } }),
        prisma.passwordResetToken.findMany({ orderBy: { id: 'asc' } }),
    ]);

    return { users, habits, completions, sessions, passwordResetTokens };
}

function verifyParity(source: SnapshotData, target: SnapshotData): void {
    const sourceCounts = buildCounts(source);
    const targetCounts = buildCounts(target);
    for (const key of Object.keys(sourceCounts) as Array<keyof typeof sourceCounts>) {
        if (sourceCounts[key] !== targetCounts[key]) {
            throw new Error(`Row count mismatch on ${key}: source=${sourceCounts[key]}, target=${targetCounts[key]}`);
        }
    }

    const sourceDigests = buildNonPiiDigests(source);
    const targetDigests = buildNonPiiDigests(target);
    for (const key of Object.keys(sourceDigests) as Array<keyof typeof sourceDigests>) {
        if (sourceDigests[key] !== targetDigests[key]) {
            throw new Error(`Structural SHA-256 digest mismatch on ${key}`);
        }
    }

    validateSnapshotConstraints(target);
}

function parseArgs(argv: string[]) {
    let sourcePath = '';
    let dryRun = false;
    let verifyOnly = false;

    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg === '--source' && argv[i + 1]) {
            sourcePath = path.resolve(argv[i + 1]);
            i += 1;
        } else if (arg === '--dry-run') {
            dryRun = true;
        } else if (arg === '--verify-only') {
            verifyOnly = true;
        }
    }

    if (!sourcePath) {
        throw new Error('Missing required --source <path-to-sqlite-copy> argument.');
    }
    return { sourcePath, dryRun, verifyOnly };
}

async function main(): Promise<void> {
    const { sourcePath, dryRun, verifyOnly } = parseArgs(process.argv.slice(2));
    const snapshot = readSqliteSnapshot(sourcePath);
    const counts = buildCounts(snapshot);
    const digests = buildNonPiiDigests(snapshot);

    console.log('SQLITE_SOURCE_VALIDATED:', JSON.stringify({ counts, digests }));
    if (dryRun) {
        console.log('DRY_RUN_COMPLETE: No PostgreSQL connection attempted.');
        return;
    }

    const targetUrl = (process.env.DIRECT_URL || process.env.DATABASE_URL || '').trim();
    if (!targetUrl.startsWith('postgresql://') && !targetUrl.startsWith('postgres://')) {
        throw new Error('DIRECT_URL or DATABASE_URL must be set to a postgresql:// or postgres:// connection string.');
    }

    const prisma = new PrismaClient({ datasources: { db: { url: targetUrl } } });
    try {
        if (verifyOnly) {
            const targetSnapshot = await readPostgresSnapshot(prisma);
            verifyParity(snapshot, targetSnapshot);
            console.log('POSTGRES_PARITY_VERIFIED:', JSON.stringify(buildCounts(targetSnapshot)));
            return;
        }

        const existingTargetCounts = {
            User: await prisma.user.count(),
            Habit: await prisma.habit.count(),
            Completion: await prisma.completion.count(),
            Session: await prisma.session.count(),
            PasswordResetToken: await prisma.passwordResetToken.count(),
        };
        if (Object.values(existingTargetCounts).some((n) => n > 0)) {
            throw new Error(
                `Refusing to migrate into non-empty PostgreSQL database: ${JSON.stringify(existingTargetCounts)}`
            );
        }

        await prisma.$transaction(
            async (tx) => {
                if (snapshot.users.length > 0) {
                    await tx.user.createMany({ data: snapshot.users });
                }
                if (snapshot.habits.length > 0) {
                    await tx.habit.createMany({ data: snapshot.habits });
                }
                if (snapshot.completions.length > 0) {
                    await tx.completion.createMany({ data: snapshot.completions });
                }
                if (snapshot.sessions.length > 0) {
                    await tx.session.createMany({ data: snapshot.sessions });
                }
                if (snapshot.passwordResetTokens.length > 0) {
                    await tx.passwordResetToken.createMany({ data: snapshot.passwordResetTokens });
                }
            },
            { maxWait: 10_000, timeout: 60_000 }
        );

        const targetSnapshot = await readPostgresSnapshot(prisma);
        verifyParity(snapshot, targetSnapshot);
        console.log('POSTGRES_MIGRATION_AND_PARITY_VERIFIED:', JSON.stringify(buildCounts(targetSnapshot)));
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((err) => {
    console.error('MIGRATION_FAILED:', err instanceof Error ? err.message : String(err));
    process.exit(1);
});
