import path from 'path';
import dotenv from 'dotenv';

// Load server/.env reliably regardless of whether node starts from repo root, server/, or serverless wrapper
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(process.cwd(), 'server/.env') });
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

function toHttpsOrigin(hostOrUrl: string | undefined): string | null {
    const trimmed = hostOrUrl?.trim();
    if (!trimmed) return null;
    if (trimmed.includes('*')) {
        throw new Error('Wildcard "*" is not permitted in Vercel origin configuration.');
    }
    if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
        return trimmed.replace(/\/+$/, '');
    }
    return `https://${trimmed.replace(/\/+$/, '')}`;
}

export function getAllowedOrigins(): string[] {
    const devDefaults = IS_EXPLICIT_DEV
        ? ['http://localhost:5173', 'http://127.0.0.1:5173']
        : [];
    const configured = process.env.CLIENT_ORIGIN
        ?.split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);

    if (configured?.some((origin) => origin.includes('*'))) {
        throw new Error('Wildcard "*" is not permitted in CLIENT_ORIGIN when credentials are enabled.');
    }

    const vercelOrigins: string[] = [];
    if (process.env.VERCEL === '1') {
        const vercelEnv = process.env.VERCEL_ENV?.trim();
        const includeDeploymentHosts =
            vercelEnv === 'preview' || !configured || configured.length === 0;

        if (includeDeploymentHosts) {
            for (const candidate of [
                process.env.VERCEL_URL,
                process.env.VERCEL_BRANCH_URL,
                process.env.VERCEL_PROJECT_PRODUCTION_URL,
            ]) {
                const origin = toHttpsOrigin(candidate);
                if (origin) vercelOrigins.push(origin);
            }
        }
    }

    return Array.from(new Set([...devDefaults, ...(configured ?? []), ...vercelOrigins]));
}

export interface UpstashRedisConfig {
    url: string;
    token: string;
}

export function getUpstashRedisConfig(): UpstashRedisConfig | null {
    const url = process.env.UPSTASH_REDIS_REST_URL?.trim() || '';
    const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim() || '';

    if (IS_EXPLICIT_DEV) {
        if (!url && !token) {
            return null;
        }
        if (!url || !token) {
            throw new Error(
                'Both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must be set together when configuring Redis in development.'
            );
        }
    } else if (!url || !token) {
        throw new Error(
            'UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required outside explicit development mode.'
        );
    }

    let parsed: URL;
    try {
        parsed = new URL(url);
    } catch {
        throw new Error('UPSTASH_REDIS_REST_URL must be a valid URL.');
    }

    const isLoopbackHttp =
        parsed.protocol === 'http:' &&
        (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost');

    if (parsed.protocol !== 'https:' && !isLoopbackHttp) {
        throw new Error('UPSTASH_REDIS_REST_URL must use https://.');
    }

    return { url, token };
}
