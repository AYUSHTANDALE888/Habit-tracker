import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/env';

export interface AuthUserPayload {
    id: string;
    email: string;
    subscriptionTier: string;
}

export interface AuthRequest extends Request {
    user?: AuthUserPayload;
}

export const authenticateToken = (req: AuthRequest, res: Response, next: NextFunction): void => {
    const token = req.cookies?.token;

    if (!token || typeof token !== 'string') {
        res.status(401).json({ error: 'Authentication required' });
        return;
    }

    try {
        const verified = jwt.verify(token, getJwtSecret()) as AuthUserPayload;
        if (!verified || typeof verified.id !== 'string') {
            res.status(401).json({ error: 'Invalid session' });
            return;
        }
        req.user = {
            id: verified.id,
            email: verified.email,
            subscriptionTier: verified.subscriptionTier,
        };
        next();
    } catch {
        res.status(401).json({ error: 'Invalid or expired session' });
    }
};
