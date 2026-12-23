import path from 'path';
import dotenv from 'dotenv';

// Load server/.env reliably regardless of whether node starts from repo root or server/
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const DEV_JWT_FALLBACK = 'habitflow-dev-only-jwt-secret-change-in-production';

export const NODE_ENV = process.env.NODE_ENV || 'development';
export const PORT = Number(process.env.PORT) || 3000;

export function getJwtSecret(): string {
    const secret = process.env.JWT_SECRET?.trim();
    if (secret) {
        return secret;
    }

    if (NODE_ENV === 'production') {
        throw new Error('JWT_SECRET environment variable is required in production.');
    }

    return DEV_JWT_FALLBACK;
}

export function getAllowedOrigins(): string[] {
    const defaults = ['http://localhost:5173', 'http://127.0.0.1:5173'];
    const configured = process.env.CLIENT_ORIGIN
        ?.split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);

    if (!configured || configured.length === 0) {
        return defaults;
    }

    return Array.from(new Set([...defaults, ...configured]));
}
