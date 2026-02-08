import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';

const prisma = new PrismaClient();

const registerSchema = z.object({
    email: z.string().email(),
    password: z.string().min(6),
    fullName: z.string().optional(),
});

const loginSchema = z.object({
    email: z.string().email(),
    password: z.string(),
});

export const register = async (req: Request, res: Response): Promise<void> => {
    try {
        const { email, password, fullName } = registerSchema.parse(req.body);

        const existingUser = await prisma.user.findUnique({ where: { email } });
        if (existingUser) {
            res.status(400).json({ error: 'User already exists' });
            return;
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const user = await prisma.user.create({
            data: {
                email,
                passwordHash,
                fullName,
            },
        });

        const token = jwt.sign(
            { id: user.id, email: user.email, subscriptionTier: user.subscriptionTier },
            process.env.JWT_SECRET as string,
            { expiresIn: '7d' }
        );

        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        });

        res.status(201).json({ user: { id: user.id, email: user.email, fullName: user.fullName, subscriptionTier: user.subscriptionTier } });
    } catch (error) {
        if (error instanceof z.ZodError) {
            res.status(400).json({ error: error.issues });
        } else {
            console.error(error);
            res.status(500).json({ error: 'Server error' });
        }
    }
};

export const login = async (req: Request, res: Response): Promise<void> => {
    try {
        const { email, password } = loginSchema.parse(req.body);

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
            res.status(400).json({ error: 'Invalid credentials' });
            return;
        }

        const isMatch = await bcrypt.compare(password, user.passwordHash);
        if (!isMatch) {
            res.status(400).json({ error: 'Invalid credentials' });
            return;
        }

        const token = jwt.sign(
            { id: user.id, email: user.email, subscriptionTier: user.subscriptionTier },
            process.env.JWT_SECRET as string,
            { expiresIn: '7d' }
        );

        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });

        res.json({ user: { id: user.id, email: user.email, fullName: user.fullName, subscriptionTier: user.subscriptionTier } });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
};

export const logout = (req: Request, res: Response) => {
    res.clearCookie('token');
    res.json({ message: 'Logged out' });
};

export const me = async (req: Request, res: Response) => {
    const authReq = req as any; // Using explicit type casting if interface extension isn't picked up globally
    try {
        const user = await prisma.user.findUnique({ where: { id: authReq.user.id } });
        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }
        res.json({ user: { id: user.id, email: user.email, fullName: user.fullName, subscriptionTier: user.subscriptionTier, avatarUrl: user.avatarUrl } });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
};

const updateProfileSchema = z.object({
    fullName: z.string().optional(),
    avatarUrl: z.string().url().optional().or(z.literal('')),
});

export const updateProfile = async (req: Request, res: Response) => {
    const authReq = req as any;
    try {
        const { fullName, avatarUrl } = updateProfileSchema.parse(req.body);

        const user = await prisma.user.update({
            where: { id: authReq.user.id },
            data: {
                ...(fullName && { fullName }),
                ...(avatarUrl !== undefined && { avatarUrl }),
            },
        });

        res.json({ user: { id: user.id, email: user.email, fullName: user.fullName, subscriptionTier: user.subscriptionTier, avatarUrl: user.avatarUrl } });
    } catch (error) {
        if (error instanceof z.ZodError) {
            res.status(400).json({ error: error.issues });
        } else {
            res.status(500).json({ error: 'Server error' });
        }
    }
};
