import path from 'path';
import dotenv from 'dotenv';

// Load server/.env reliably regardless of whether node starts from repo root or server/
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const DEV_JWT_FALLBACK = 'habitflow-dev-only-jwt-secret-change-in-production';

const rawNodeEnv = process.env.NODE_ENV?.trim();
export const IS_EXPLICIT_DEV = rawNodeEnv === 'development';
export const NODE_ENV = rawNodeEnv || 'production';
export const PORT = Number(process.env.PORT) || 3000;

export function getJwtSecret(): string {
    const secret = process.env.JWT_SECRET?.trim();
    if (secret) {
        return secret;
    }

    if (IS_EXPLICIT_DEV) {
        return DEV_JWT_FALLBACK;
    }

    throw new Error('JWT_SECRET environment variable is required outside explicit development mode.');
}

export function isCookieSecure(): boolean {
    const override = process.env.COOKIE_SECURE?.trim().toLowerCase();
    if (override === 'true') return true;
    if (override === 'false') return false;
    return NODE_ENV === 'production';
}

export function getAllowedOrigins(): string[] {
    const devDefaults = IS_EXPLICIT_DEV
        ? ['http://localhost:5173', 'http://127.0.0.1:5173']
        : [];
    const configured = process.env.CLIENT_ORIGIN
        ?.split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);

    if (!configured || configured.length === 0) {
        return devDefaults;
    }

    return Array.from(new Set([...devDefaults, ...configured]));
}
