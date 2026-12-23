import './config/env';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';

import { getAllowedOrigins } from './config/env';
import authRoutes from './routes/auth';
import habitRoutes from './routes/habits';
import completionRoutes from './routes/completions';
import analyticsRoutes from './routes/analytics';

const app = express();
const allowedOrigins = getAllowedOrigins();

app.use(
    cors({
        origin: (origin, callback) => {
            // Allow non-browser clients (curl/health checks) or configured local origins
            if (!origin || allowedOrigins.includes(origin)) {
                callback(null, true);
                return;
            }
            callback(new Error(`CORS origin denied: ${origin}`));
        },
        credentials: true,
    })
);
app.use(express.json());
app.use(cookieParser());

app.use('/api/auth', authRoutes);
app.use('/api/habits', habitRoutes);
app.use('/api/completions', completionRoutes);
app.use('/api/analytics', analyticsRoutes);

app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
});

export default app;
