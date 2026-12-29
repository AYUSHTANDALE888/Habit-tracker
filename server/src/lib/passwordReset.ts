import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from './prisma';

export const RESET_TOKEN_MIN_LENGTH = 16;
export const RESET_TOKEN_MAX_LENGTH = 256;
export const RESET_PASSWORD_MIN_LENGTH = 12;
export const RESET_PASSWORD_MAX_LENGTH = 128;
export const RESET_TOKEN_DEFAULT_TTL_MINUTES = 20;
export const RESET_TOKEN_MIN_TTL_MINUTES = 5;
export const RESET_TOKEN_MAX_TTL_MINUTES = 60;

export class ResetTargetNotFoundError extends Error {
    constructor() {
        super('Target user not found');
        this.name = 'ResetTargetNotFoundError';
    }
}

export class InvalidResetTokenError extends Error {
    readonly tokenId: string | null;

    constructor(tokenId: string | null = null) {
        super('Reset link is invalid or has expired');
        this.name = 'InvalidResetTokenError';
        this.tokenId = tokenId;
    }
}

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const resetTargetUserIdSchema = z
    .string()
    .trim()
    .regex(UUID_REGEX, 'User ID must be a valid UUID');

export function hashResetToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
}

const ALLOWED_AUDIT_KEYS = new Set([
    'userId',
    'tokenId',
    'expiresAt',
    'ttlMinutes',
    'lockApplied',
    'revokedPreviousCount',
    'revokedSessionCount',
    'outcome',
    'reason',
]);

export type SecurityAuditDetails = Partial<{
    userId: string;
    tokenId: string | null;
    expiresAt: string;
    ttlMinutes: number;
    lockApplied: boolean;
    revokedPreviousCount: number;
    revokedSessionCount: number;
    outcome: 'success' | 'rejected' | 'error';
    reason: string;
}>;

/**
 * Emits a structured security audit line containing only safe identifiers
 * and non-sensitive operational metadata. Never logs emails, names, passwords,
 * password hashes, raw reset tokens, or reset URLs.
 */
export function logAuthSecurityAudit(
    event: string,
    details: SecurityAuditDetails
): void {
    const safePayload: Record<string, string | number | boolean | null> = {
        timestamp: new Date().toISOString(),
        event,
    };
    for (const [key, value] of Object.entries(details)) {
        if (ALLOWED_AUDIT_KEYS.has(key) && value !== undefined) {
            safePayload[key] = value;
        }
    }
    console.info(`[SECURITY_AUDIT] ${JSON.stringify(safePayload)}`);
}

export interface IssueResetTokenOptions {
    userId: string;
    ttlMinutes?: number;
    lockAccountHash?: boolean;
}

export interface IssuedResetTokenResult {
    tokenId: string;
    userId: string;
    expiresAt: Date;
    ttlMinutes: number;
    lockApplied: boolean;
    revokedPreviousCount: number;
    rawToken: string;
}

/**
 * Generates a one-time cryptographically random reset token for a single user,
 * storing only its SHA-256 digest in PasswordResetToken and revoking any prior
 * unused reset tokens for that user.
 */
export async function issueAdminResetToken(
    options: IssueResetTokenOptions
): Promise<IssuedResetTokenResult> {
    const validatedUserId = resetTargetUserIdSchema.parse(options.userId);
    const requestedTtl = options.ttlMinutes ?? RESET_TOKEN_DEFAULT_TTL_MINUTES;
    if (
        !Number.isInteger(requestedTtl) ||
        requestedTtl < RESET_TOKEN_MIN_TTL_MINUTES ||
        requestedTtl > RESET_TOKEN_MAX_TTL_MINUTES
    ) {
        throw new Error(
            `TTL must be an integer between ${RESET_TOKEN_MIN_TTL_MINUTES} and ${RESET_TOKEN_MAX_TTL_MINUTES} minutes`
        );
    }

    const lockAccountHash = Boolean(options.lockAccountHash);
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = hashResetToken(rawToken);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + requestedTtl * 60 * 1000);
    const lockSecretHash = lockAccountHash
        ? await bcrypt.hash(crypto.randomBytes(32).toString('base64url'), 10)
        : null;

    const result = await prisma.$transaction(async (tx) => {
        const user = await tx.user.findUnique({
            where: { id: validatedUserId },
            select: { id: true },
        });
        if (!user) {
            throw new ResetTargetNotFoundError();
        }

        const revokedPrior = await tx.passwordResetToken.updateMany({
            where: {
                userId: user.id,
                usedAt: null,
                revokedAt: null,
            },
            data: { revokedAt: now },
        });

        let revokedSessionsCount = 0;
        if (lockSecretHash !== null) {
            await tx.user.update({
                where: { id: user.id },
                data: {
                    passwordHash: lockSecretHash,
                    tokenVersion: { increment: 1 },
                },
            });
            const revokedSessions = await tx.session.updateMany({
                where: { userId: user.id, revokedAt: null },
                data: { revokedAt: now },
            });
            revokedSessionsCount = revokedSessions.count;
        }

        const created = await tx.passwordResetToken.create({
            data: {
                userId: user.id,
                tokenHash,
                expiresAt,
            },
            select: { id: true, userId: true, expiresAt: true },
        });

        return {
            tokenId: created.id,
            userId: created.userId,
            expiresAt: created.expiresAt,
            revokedPreviousCount: revokedPrior.count,
            revokedSessionsCount,
        };
    });

    logAuthSecurityAudit('ADMIN_RESET_TOKEN_ISSUED', {
        userId: result.userId,
        tokenId: result.tokenId,
        expiresAt: result.expiresAt.toISOString(),
        ttlMinutes: requestedTtl,
        lockApplied: lockAccountHash,
        revokedPreviousCount: result.revokedPreviousCount,
        revokedSessionCount: result.revokedSessionsCount,
        outcome: 'success',
    });

    return {
        tokenId: result.tokenId,
        userId: result.userId,
        expiresAt: result.expiresAt,
        ttlMinutes: requestedTtl,
        lockApplied: lockAccountHash,
        revokedPreviousCount: result.revokedPreviousCount,
        rawToken,
    };
}
