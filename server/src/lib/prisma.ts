import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
    globalForPrisma.prisma ??
    new PrismaClient({
        log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    });

// Persist the PrismaClient singleton on globalThis in both development and production
// so warm serverless invocations never allocate duplicate client/pool instances.
globalForPrisma.prisma = prisma;
