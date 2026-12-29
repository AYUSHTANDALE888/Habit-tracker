import { CookieOptions, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { getJwtSecret, isCookieSecure } from '../config/env';
import { toDateOnlyString } from '../lib/dates';
import {
    InvalidResetTokenError,
    RESET_PASSWORD_MAX_LENGTH,
    RESET_PASSWORD_MIN_LENGTH,
    RESET_TOKEN_MAX_LENGTH,
    RESET_TOKEN_MIN_LENGTH,
    hashResetToken,
    logAuthSecurityAudit,
} from '../lib/passwordReset';
import { AuthRequest, JwtSessionPayload } from '../middleware/auth';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function getCookieOptions(): CookieOptions {
    return {
        httpOnly: true,
        sameSite: 'lax',
        secure: isCookieSecure(),
        maxAge: SEVEN_DAYS_MS,
        path: '/',
    };
}

function getClearCookieOptions(): CookieOptions {
    return {
        httpOnly: true,
        sameSite: 'lax',
        secure: isCookieSecure(),
        path: '/',
    };
}

function sanitizeUser(user: {
    id: string;
    email: string;
    fullName: string | null;
    subscriptionTier: string;
    avatarUrl: string | null;
    createdAt: Date;
}) {
    return {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        subscriptionTier: user.subscriptionTier,
        avatarUrl: user.avatarUrl,
        createdAt: user.createdAt.toISOString(),
    };
}

function signSessionToken(payload: JwtSessionPayload): string {
    return jwt.sign(payload, getJwtSecret(), {
        algorithm: 'HS256',
        expiresIn: '7d',
    });
}

function isSafeHttpUrl(value: string): boolean {
    try {
        const parsed = new URL(value);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
        return false;
    }
}

const registerSchema = z.object({
    email: z.string().trim().email('Please enter a valid email address').transform((v) => v.toLowerCase()),
    password: z
        .string()
        .min(6, 'Password must be at least 6 characters')
        .max(128, 'Password must be 128 characters or fewer'),
    fullName: z.string().trim().min(1, 'Full name is required').max(80, 'Full name is too long').optional(),
});

const loginSchema = z.object({
    email: z.string().trim().email('Please enter a valid email address').transform((v) => v.toLowerCase()),
    password: z.string().min(1, 'Password is required'),
});

const updateProfileSchema = z.object({
    fullName: z.string().trim().min(1, 'Full name cannot be empty').max(80, 'Full name is too long').optional(),
    avatarUrl: z
        .string()
        .trim()
        .max(500, 'Avatar URL is too long')
        .refine((v) => v === '' || isSafeHttpUrl(v), 'Avatar URL must use http:// or https://')
        .optional(),
});

const changePasswordSchema = z
    .object({
        currentPassword: z.string().min(1, 'Current password is required'),
        newPassword: z
            .string()
            .min(6, 'New password must be at least 6 characters')
            .max(128, 'New password is too long'),
        confirmPassword: z.string().min(1, 'Please confirm your new password'),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
        message: 'New password and confirmation do not match',
        path: ['confirmPassword'],
    });

const resetPasswordTokenSchema = z
    .string()
    .trim()
    .min(RESET_TOKEN_MIN_LENGTH, 'Reset link is invalid or has expired')
    .max(RESET_TOKEN_MAX_LENGTH, 'Reset link is invalid or has expired');

const resetPasswordBodySchema = z
    .object({
        newPassword: z
            .string()
            .min(
                RESET_PASSWORD_MIN_LENGTH,
                `Password must be at least ${RESET_PASSWORD_MIN_LENGTH} characters`
            )
            .max(
                RESET_PASSWORD_MAX_LENGTH,
                `Password must be ${RESET_PASSWORD_MAX_LENGTH} characters or fewer`
            )
            .refine((value) => value.trim().length > 0, 'Password cannot be only whitespace'),
        confirmPassword: z.string().min(1, 'Please confirm your new password'),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
        message: 'New password and confirmation do not match',
        path: ['confirmPassword'],
    });

export const register = async (req: Request, res: Response): Promise<void> => {
    try {
        const { email, password, fullName } = registerSchema.parse(req.body);

        const existingUser = await prisma.user.findUnique({ where: { email } });
        if (existingUser) {
            res.status(409).json({ error: 'An account with this email already exists' });
            return;
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const expiresAt = new Date(Date.now() + SEVEN_DAYS_MS);

        const { user, session } = await prisma.$transaction(async (tx) => {
            const createdUser = await tx.user.create({
                data: {
                    email,
                    passwordHash,
                    fullName: fullName || null,
                },
            });

            const createdSession = await tx.session.create({
                data: {
                    userId: createdUser.id,
                    tokenVersion: createdUser.tokenVersion,
                    expiresAt,
                },
            });

            return { user: createdUser, session: createdSession };
        });

        const token = signSessionToken({
            id: user.id,
            email: user.email,
            subscriptionTier: user.subscriptionTier,
            sid: session.id,
            tv: user.tokenVersion,
        });
        res.cookie('token', token, getCookieOptions());
        res.status(201).json({ user: sanitizeUser(user) });
    } catch (error) {
        if (error instanceof z.ZodError) {
            res.status(400).json({ error: error.issues[0]?.message || 'Invalid registration data' });
            return;
        }
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            res.status(409).json({ error: 'An account with this email already exists' });
            return;
        }
        console.error('Register error:', error);
        res.status(500).json({ error: 'Unable to create account' });
    }
};

export const login = async (req: Request, res: Response): Promise<void> => {
    try {
        const { email, password } = loginSchema.parse(req.body);

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
            res.status(401).json({ error: 'Invalid email or password' });
            return;
        }

        const isMatch = await bcrypt.compare(password, user.passwordHash);
        if (!isMatch) {
            res.status(401).json({ error: 'Invalid email or password' });
            return;
        }

        const now = new Date();
        const expiresAt = new Date(now.getTime() + SEVEN_DAYS_MS);

        const [, session] = await prisma.$transaction([
            prisma.session.deleteMany({
                where: {
                    userId: user.id,
                    OR: [{ expiresAt: { lt: now } }, { revokedAt: { not: null } }],
                },
            }),
            prisma.session.create({
                data: {
                    userId: user.id,
                    tokenVersion: user.tokenVersion,
                    expiresAt,
                },
            }),
        ]);

        const token = signSessionToken({
            id: user.id,
            email: user.email,
            subscriptionTier: user.subscriptionTier,
            sid: session.id,
            tv: user.tokenVersion,
        });
        res.cookie('token', token, getCookieOptions());
        res.json({ user: sanitizeUser(user) });
    } catch (error) {
        if (error instanceof z.ZodError) {
            res.status(400).json({ error: error.issues[0]?.message || 'Invalid login input' });
            return;
        }
        console.error('Login error:', error);
        res.status(500).json({ error: 'Unable to sign in' });
    }
};

export const logout = async (req: Request, res: Response): Promise<void> => {
    const token = req.cookies?.token;

    if (typeof token === 'string' && token) {
        try {
            const verified = jwt.verify(token, getJwtSecret(), {
                algorithms: ['HS256'],
                ignoreExpiration: true,
            }) as Partial<JwtSessionPayload>;

            if (typeof verified.sid === 'string') {
                await prisma.session.updateMany({
                    where: { id: verified.sid, revokedAt: null },
                    data: { revokedAt: new Date() },
                });
            }
        } catch {
            // Invalid token still gets cleared from browser cookie below
        }
    }

    res.clearCookie('token', getClearCookieOptions());
    res.json({ message: 'Logged out' });
};

export const me = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
        if (!user) {
            res.clearCookie('token', getClearCookieOptions());
            res.status(401).json({ error: 'Session user not found' });
            return;
        }
        res.json({ user: sanitizeUser(user) });
    } catch (error) {
        console.error('Fetch session error:', error);
        res.status(500).json({ error: 'Unable to verify session' });
    }
};

export const updateProfile = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { fullName, avatarUrl } = updateProfileSchema.parse(req.body);

        const user = await prisma.user.update({
            where: { id: req.user!.id },
            data: {
                ...(fullName !== undefined && { fullName }),
                ...(avatarUrl !== undefined && { avatarUrl: avatarUrl || null }),
            },
        });

        res.json({ user: sanitizeUser(user) });
    } catch (error) {
        if (error instanceof z.ZodError) {
            res.status(400).json({ error: error.issues[0]?.message || 'Invalid profile data' });
            return;
        }
        console.error('Update profile error:', error);
        res.status(500).json({ error: 'Unable to update profile' });
    }
};

export const exportUserData = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user!.id;
        const [user, habits, completions] = await Promise.all([
            prisma.user.findUnique({ where: { id: userId } }),
            prisma.habit.findMany({
                where: { userId },
                orderBy: { createdAt: 'asc' },
            }),
            prisma.completion.findMany({
                where: { userId },
                orderBy: { date: 'desc' },
            }),
        ]);

        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        res.json({
            exportedAt: new Date().toISOString(),
            user: sanitizeUser(user),
            habits: habits.map((h) => ({
                id: h.id,
                name: h.name,
                icon: h.icon,
                color: h.color,
                isActive: h.isActive,
                createdAt: h.createdAt.toISOString(),
            })),
            completions: completions.map((c) => ({
                id: c.id,
                habitId: c.habitId,
                date: toDateOnlyString(c.date),
                completedAt: c.completedAt.toISOString(),
            })),
        });
    } catch (error) {
        console.error('Export data error:', error);
        res.status(500).json({ error: 'Unable to export user data' });
    }
};

export const changePassword = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);

        if (currentPassword === newPassword) {
            res.status(400).json({ error: 'New password must be different from your current password' });
            return;
        }

        const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
        if (!user) {
            res.status(404).json({ error: 'Account not found' });
            return;
        }

        const isCurrentValid = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!isCurrentValid) {
            res.status(400).json({ error: 'Current password is incorrect' });
            return;
        }

        const nextPasswordHash = await bcrypt.hash(newPassword, 10);
        const now = new Date();
        const expiresAt = new Date(now.getTime() + SEVEN_DAYS_MS);

        const { updatedUser, nextSession } = await prisma.$transaction(async (tx) => {
            const savedUser = await tx.user.update({
                where: { id: user.id },
                data: {
                    passwordHash: nextPasswordHash,
                    tokenVersion: { increment: 1 },
                },
            });

            // Revoke all previously issued sessions for this account
            await tx.session.updateMany({
                where: { userId: user.id, revokedAt: null },
                data: { revokedAt: now },
            });

            // Issue a fresh session for the current authenticated request
            const freshSession = await tx.session.create({
                data: {
                    userId: user.id,
                    tokenVersion: savedUser.tokenVersion,
                    expiresAt,
                },
            });

            return { updatedUser: savedUser, nextSession: freshSession };
        });

        const nextToken = signSessionToken({
            id: updatedUser.id,
            email: updatedUser.email,
            subscriptionTier: updatedUser.subscriptionTier,
            sid: nextSession.id,
            tv: updatedUser.tokenVersion,
        });
        res.cookie('token', nextToken, getCookieOptions());
        res.json({ message: 'Password updated successfully' });
    } catch (error) {
        if (error instanceof z.ZodError) {
            res.status(400).json({ error: error.issues[0]?.message || 'Invalid password input' });
            return;
        }
        console.error('Change password error:', error);
        res.status(500).json({ error: 'Unable to update password' });
    }
};

export const resetPassword = async (req: Request, res: Response): Promise<void> => {
    try {
        const rawBody = (req.body ?? {}) as Record<string, unknown>;
        const tokenParsed = resetPasswordTokenSchema.safeParse(rawBody.token);
        if (!tokenParsed.success) {
            logAuthSecurityAudit('PASSWORD_RESET_ATTEMPT', {
                outcome: 'rejected',
                reason: 'malformed_token',
            });
            res.status(400).json({ error: 'Reset link is invalid or has expired' });
            return;
        }

        const { newPassword } = resetPasswordBodySchema.parse({
            newPassword: rawBody.newPassword,
            confirmPassword: rawBody.confirmPassword,
        });

        const tokenHash = hashResetToken(tokenParsed.data);
        const now = new Date();
        const existingRecord = await prisma.passwordResetToken.findUnique({
            where: { tokenHash },
            select: {
                id: true,
                userId: true,
                usedAt: true,
                revokedAt: true,
                expiresAt: true,
            },
        });

        if (
            !existingRecord ||
            existingRecord.usedAt !== null ||
            existingRecord.revokedAt !== null ||
            existingRecord.expiresAt <= now
        ) {
            logAuthSecurityAudit('PASSWORD_RESET_ATTEMPT', {
                userId: existingRecord?.userId,
                tokenId: existingRecord?.id ?? null,
                outcome: 'rejected',
                reason: !existingRecord
                    ? 'unknown_token'
                    : existingRecord.usedAt !== null
                    ? 'already_used'
                    : existingRecord.revokedAt !== null
                    ? 'revoked'
                    : 'expired',
            });
            res.status(400).json({ error: 'Reset link is invalid or has expired' });
            return;
        }

        const nextPasswordHash = await bcrypt.hash(newPassword, 10);
        const txNow = new Date();

        const txResult = await prisma.$transaction(async (tx) => {
            // Atomic claim guarantees single-use even under concurrent requests
            const claimed = await tx.passwordResetToken.updateMany({
                where: {
                    id: existingRecord.id,
                    usedAt: null,
                    revokedAt: null,
                    expiresAt: { gt: txNow },
                },
                data: { usedAt: txNow },
            });

            if (claimed.count !== 1) {
                throw new InvalidResetTokenError(existingRecord.id);
            }

            await tx.passwordResetToken.updateMany({
                where: {
                    userId: existingRecord.userId,
                    id: { not: existingRecord.id },
                    usedAt: null,
                    revokedAt: null,
                },
                data: { revokedAt: txNow },
            });

            await tx.user.update({
                where: { id: existingRecord.userId },
                data: {
                    passwordHash: nextPasswordHash,
                    tokenVersion: { increment: 1 },
                },
            });

            const revokedSessions = await tx.session.updateMany({
                where: { userId: existingRecord.userId, revokedAt: null },
                data: { revokedAt: txNow },
            });

            return { revokedSessionCount: revokedSessions.count };
        });

        logAuthSecurityAudit('PASSWORD_RESET_COMPLETED', {
            userId: existingRecord.userId,
            tokenId: existingRecord.id,
            revokedSessionCount: txResult.revokedSessionCount,
            outcome: 'success',
        });

        // Explicitly clear any browser session cookie and require fresh sign-in
        res.clearCookie('token', getClearCookieOptions());
        res.json({ message: 'Your password has been reset. Please sign in with your new password.' });
    } catch (error) {
        if (error instanceof InvalidResetTokenError) {
            logAuthSecurityAudit('PASSWORD_RESET_ATTEMPT', {
                tokenId: error.tokenId,
                outcome: 'rejected',
                reason: 'concurrent_claim_rejected',
            });
            res.status(400).json({ error: 'Reset link is invalid or has expired' });
            return;
        }
        if (error instanceof z.ZodError) {
            res.status(400).json({ error: error.issues[0]?.message || 'Invalid password input' });
            return;
        }
        logAuthSecurityAudit('PASSWORD_RESET_ATTEMPT', {
            outcome: 'error',
            reason: 'internal_error',
        });
        console.error('Reset password error:', error);
        res.status(500).json({ error: 'Unable to reset password' });
    }
};
