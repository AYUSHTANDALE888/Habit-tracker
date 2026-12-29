import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/env';
import { prisma } from '../lib/prisma';

export interface JwtSessionPayload {
    id: string;
    email: string;
    subscriptionTier: string;
    sid: string;
    tv: number;
}

export interface AuthUser {
    id: string;
    email: string;
    subscriptionTier: string;
    sid: string;
}

export interface AuthRequest extends Request {
    user?: AuthUser;
}

export const authenticateToken = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    const token = req.cookies?.token;

    if (!token || typeof token !== 'string') {
        res.status(401).json({ error: 'Authentication required' });
        return;
    }

    try {
        const verified = jwt.verify(token, getJwtSecret(), {
            algorithms: ['HS256'],
        }) as Partial<JwtSessionPayload>;

        if (
            !verified ||
            typeof verified.id !== 'string' ||
            typeof verified.sid !== 'string' ||
            typeof verified.tv !== 'number'
        ) {
            res.status(401).json({ error: 'Invalid session' });
            return;
        }

        const session = await prisma.session.findUnique({
            where: { id: verified.sid },
            select: {
                id: true,
                userId: true,
                tokenVersion: true,
                revokedAt: true,
                expiresAt: true,
                user: {
                    select: {
                        id: true,
                        email: true,
                        subscriptionTier: true,
                        tokenVersion: true,
                    },
                },
            },
        });

        if (
            !session ||
            !session.user ||
            session.userId !== verified.id ||
            session.revokedAt !== null ||
            session.expiresAt <= new Date() ||
            session.tokenVersion !== verified.tv ||
            session.user.tokenVersion !== verified.tv
        ) {
            res.status(401).json({ error: 'Session expired or revoked' });
            return;
        }

        req.user = {
            id: session.user.id,
            email: session.user.email,
            subscriptionTier: session.user.subscriptionTier,
            sid: session.id,
        };
        next();
    } catch {
        res.status(401).json({ error: 'Invalid or expired session' });
    }
};
