import '../src/config/env';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/prisma';
import { addDaysDateOnly, getLocalTodayString, parseDateOnlyUTC } from '../src/lib/dates';

interface DemoHabitSeed {
    name: string;
    icon: string;
    color: string;
    // Rolling 7-day completion mask ending today: [day-6, day-5, day-4, day-3, day-2, day-1, today]
    pattern: [boolean, boolean, boolean, boolean, boolean, boolean, boolean];
}

const DEMO_HABITS: DemoHabitSeed[] = [
    {
        name: 'Drink 2L water',
        icon: 'droplets',
        color: '#388186',
        pattern: [true, true, true, true, true, true, true],
    },
    {
        name: 'Morning mobility — 15 min',
        icon: 'activity',
        color: '#292929',
        pattern: [true, false, true, true, true, true, true],
    },
    {
        name: 'Deep work block (no phone)',
        icon: 'focus',
        color: '#A5E9E1',
        pattern: [true, true, false, true, true, true, true],
    },
    {
        name: 'Read 20 pages',
        icon: 'book',
        color: '#2D6B70',
        pattern: [true, true, true, false, true, true, false],
    },
    {
        name: 'Evening reflection note',
        icon: 'pen',
        color: '#595959',
        pattern: [false, true, true, true, true, false, false],
    },
];

async function main(): Promise<void> {
    const email = 'alex@habitflow.app';
    const passwordHash = await bcrypt.hash('demo1234', 10);
    const todayStr = getLocalTodayString();
    const rolling7Days = Array.from({ length: 7 }, (_, i) => addDaysDateOnly(todayStr, i - 6));
    const habitCreatedAt = parseDateOnlyUTC(rolling7Days[0]);

    const alex = await prisma.user.upsert({
        where: { email },
        update: {
            fullName: 'Alex Rivera',
            passwordHash,
        },
        create: {
            email,
            passwordHash,
            fullName: 'Alex Rivera',
            subscriptionTier: 'free',
        },
    });

    await prisma.$transaction(async (tx) => {
        for (const seedHabit of DEMO_HABITS) {
            const existingMatches = await tx.habit.findMany({
                where: { userId: alex.id, name: seedHabit.name },
                orderBy: { createdAt: 'asc' },
            });

            let habitId: string;
            if (existingMatches.length > 0) {
                habitId = existingMatches[0].id;
                await tx.habit.update({
                    where: { id: habitId },
                    data: {
                        icon: seedHabit.icon,
                        color: seedHabit.color,
                        isActive: true,
                    },
                });
            } else {
                const created = await tx.habit.create({
                    data: {
                        userId: alex.id,
                        name: seedHabit.name,
                        icon: seedHabit.icon,
                        color: seedHabit.color,
                        createdAt: habitCreatedAt,
                        isActive: true,
                    },
                });
                habitId = created.id;
            }

            // Reconcile rolling 7-day completions idempotently without touching dates outside this window
            for (let i = 0; i < rolling7Days.length; i++) {
                const dateObj = parseDateOnlyUTC(rolling7Days[i]);
                if (seedHabit.pattern[i]) {
                    await tx.completion.upsert({
                        where: {
                            habitId_date: {
                                habitId,
                                date: dateObj,
                            },
                        },
                        update: {},
                        create: {
                            habitId,
                            userId: alex.id,
                            date: dateObj,
                        },
                    });
                } else {
                    await tx.completion.deleteMany({
                        where: {
                            habitId,
                            userId: alex.id,
                            date: dateObj,
                        },
                    });
                }
            }
        }
    });

    console.log(`Seeded demo account (${email}) with ${DEMO_HABITS.length} habits for rolling 7-day window ending ${todayStr}.`);
}

main()
    .catch((err) => {
        console.error('Seed failed:', err);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
