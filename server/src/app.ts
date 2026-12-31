import './config/env';
import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';

import { getAllowedOrigins, getJwtSecret } from './config/env';
import { prisma } from './lib/prisma';
import { RateLimitStoreError } from './lib/rateLimit';
import authRoutes from './routes/auth';
import habitRoutes from './routes/habits';
import completionRoutes from './routes/completions';
import analyticsRoutes from './routes/analytics';

// Validate JWT secret availability on startup
getJwtSecret();

class CorsOriginError extends Error {
    constructor(origin: string) {
        super(`CORS origin denied: ${origin}`);
        this.name = 'CorsOriginError';
    }
}

const app = express();
app.set('trust proxy', 1);

const allowedOrigins = getAllowedOrigins();

app.use(helmet());
app.use(
    cors({
        origin: (origin, callback) => {
            // Allow same-origin / non-browser requests without Origin header, or explicitly configured origins
            if (!origin || allowedOrigins.includes(origin)) {
                callback(null, true);
                return;
            }
            callback(new CorsOriginError(origin));
        },
        credentials: true,
    })
);
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.use('/api/auth', authRoutes);
app.use('/api/habits', habitRoutes);
app.use('/api/completions', completionRoutes);
app.use('/api/analytics', analyticsRoutes);

app.get('/health', async (_req, res) => {
    try {
        await prisma.$queryRaw`SELECT 1`;
        res.json({ status: 'ok', database: 'connected' });
    } catch {
        res.status(503).json({ status: 'error', database: 'unavailable' });
    }
});

// Centralized JSON error handler (prevents HTML stack trace leaks on CORS / malformed JSON / unhandled errors)
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof CorsOriginError) {
        res.status(403).json({ error: 'Origin not allowed' });
        return;
    }

    if (
        err instanceof SyntaxError &&
        typeof (err as { type?: string }).type === 'string' &&
        (err as { type?: string }).type === 'entity.parse.failed'
    ) {
        res.status(400).json({ error: 'Malformed JSON request body' });
        return;
    }

    if (err instanceof RateLimitStoreError) {
        res.status(503).json({ error: 'Rate limiting service temporarily unavailable. Please try again.' });
        return;
    }

    console.error('Unhandled API error:', err);
    res.status(500).json({ error: 'Internal server error' });
});

export default app;
