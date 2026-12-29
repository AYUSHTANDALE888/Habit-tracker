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

export const MIN_PRODUCTION_JWT_SECRET_LENGTH = 32;

export function getJwtSecret(): string {
    const secret = process.env.JWT_SECRET?.trim();
    if (IS_EXPLICIT_DEV) {
        return secret || DEV_JWT_FALLBACK;
    }

    if (!secret) {
        throw new Error('JWT_SECRET environment variable is required outside explicit development mode.');
    }

    if (secret === DEV_JWT_FALLBACK) {
        throw new Error('Development fallback JWT_SECRET cannot be used outside explicit development mode.');
    }

    if (secret.length < MIN_PRODUCTION_JWT_SECRET_LENGTH) {
        throw new Error(
            `JWT_SECRET must be at least ${MIN_PRODUCTION_JWT_SECRET_LENGTH} characters outside explicit development mode.`
        );
    }

    return secret;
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

    if (configured.some((origin) => origin.includes('*'))) {
        throw new Error('Wildcard "*" is not permitted in CLIENT_ORIGIN when credentials are enabled.');
    }

    return Array.from(new Set([...devDefaults, ...configured]));
}
