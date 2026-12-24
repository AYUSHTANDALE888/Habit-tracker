import { CookieOptions, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { getJwtSecret, NODE_ENV } from '../config/env';
import { toDateOnlyString } from '../lib/dates';
import { AuthRequest } from '../middleware/auth';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function getCookieOptions(): CookieOptions {
    return {
        httpOnly: true,
        sameSite: 'lax',
        secure: NODE_ENV === 'production',
        maxAge: SEVEN_DAYS_MS,
        path: '/',
    };
}

function getClearCookieOptions(): CookieOptions {
    return {
        httpOnly: true,
        sameSite: 'lax',
        secure: NODE_ENV === 'production',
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

function signAuthToken(user: { id: string; email: string; subscriptionTier: string }): string {
    return jwt.sign(
        { id: user.id, email: user.email, subscriptionTier: user.subscriptionTier },
        getJwtSecret(),
        { expiresIn: '7d' }
    );
}

const registerSchema = z.object({
    email: z.string().trim().email('Please enter a valid email address').transform((v) => v.toLowerCase()),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    fullName: z.string().trim().min(1, 'Full name is required').max(80, 'Full name is too long').optional(),
});

const loginSchema = z.object({
    email: z.string().trim().email('Please enter a valid email address').transform((v) => v.toLowerCase()),
    password: z.string().min(1, 'Password is required'),
});

const updateProfileSchema = z.object({
    fullName: z.string().trim().min(1, 'Full name cannot be empty').max(80, 'Full name is too long').optional(),
    avatarUrl: z.string().trim().url('Please enter a valid URL').optional().or(z.literal('')),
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

export const register = async (req: Request, res: Response): Promise<void> => {
    try {
        const { email, password, fullName } = registerSchema.parse(req.body);

        const existingUser = await prisma.user.findUnique({ where: { email } });
        if (existingUser) {
            res.status(409).json({ error: 'An account with this email already exists' });
            return;
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const user = await prisma.user.create({
            data: {
                email,
                passwordHash,
                fullName: fullName || null,
            },
        });

        const token = signAuthToken(user);
        res.cookie('token', token, getCookieOptions());
        res.status(201).json({ user: sanitizeUser(user) });
    } catch (error) {
        if (error instanceof z.ZodError) {
            res.status(400).json({ error: error.issues[0]?.message || 'Invalid registration data', issues: error.issues });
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

        const token = signAuthToken(user);
        res.cookie('token', token, getCookieOptions());
        res.json({ user: sanitizeUser(user) });
    } catch (error) {
        if (error instanceof z.ZodError) {
            res.status(400).json({ error: error.issues[0]?.message || 'Invalid login input', issues: error.issues });
            return;
        }
        console.error('Login error:', error);
        res.status(500).json({ error: 'Unable to sign in' });
    }
};

export const logout = (_req: Request, res: Response): void => {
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
            res.status(400).json({ error: error.issues[0]?.message || 'Invalid profile data', issues: error.issues });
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
        await prisma.user.update({
            where: { id: user.id },
            data: { passwordHash: nextPasswordHash },
        });

        res.json({ message: 'Password updated successfully' });
    } catch (error) {
        if (error instanceof z.ZodError) {
            res.status(400).json({ error: error.issues[0]?.message || 'Invalid password input', issues: error.issues });
            return;
        }
        console.error('Change password error:', error);
        res.status(500).json({ error: 'Unable to update password' });
    }
};
