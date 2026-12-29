import { Response } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import {
    addDaysDateOnly,
    computeStreaksFromDateStrings,
    getLocalTodayString,
    getMondayOfWeekDateOnly,
    getUTCTodayString,
    isValidDateOnly,
    parseDateOnlyUTC,
    toDateOnlyString,
} from '../lib/dates';

const completionSchema = z.object({
    habitId: z.string().uuid('Invalid habit ID'),
    date: z.string().refine(isValidDateOnly, 'Date must be a valid YYYY-MM-DD calendar date'),
    today: z
        .string()
        .refine(isValidDateOnly, 'Today must be a valid YYYY-MM-DD calendar date')
        .optional(),
});

export const toggleCompletion = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { habitId, date, today } = completionSchema.parse(req.body);
        const maxTimezoneToday = addDaysDateOnly(getUTCTodayString(), 1);
        const referenceToday = today
            ? today <= maxTimezoneToday
                ? today
                : maxTimezoneToday
            : getLocalTodayString();

        if (date > referenceToday) {
            res.status(400).json({ error: 'Future completion dates are not allowed' });
            return;
        }

        const dateObj = parseDateOnlyUTC(date);
        const userId = req.user!.id;

        const habit = await prisma.habit.findUnique({ where: { id: habitId } });
        if (!habit || habit.userId !== userId) {
            res.status(404).json({ error: 'Habit not found' });
            return;
        }

        const result = await prisma.$transaction(async (tx) => {
            const deleted = await tx.completion.deleteMany({
                where: {
                    habitId,
                    userId,
                    date: dateObj,
                },
            });

            if (deleted.count > 0) {
                return { completed: false, date };
            }

            await tx.completion.create({
                data: {
                    habitId,
                    userId,
                    date: dateObj,
                },
            });
            return { completed: true, date };
        });

        // Compute targeted single-habit ledger summary so callers avoid rescanning all user completions
        const habitCompletions = await prisma.completion.findMany({
            where: {
                habitId,
                userId,
                date: { lte: parseDateOnlyUTC(referenceToday) },
            },
            select: { date: true },
        });
        const dateSet = new Set(habitCompletions.map((c) => toDateOnlyString(c.date)));
        const { currentStreak, longestStreak } = computeStreaksFromDateStrings(
            Array.from(dateSet),
            referenceToday
        );
        const last7Dates = Array.from({ length: 7 }, (_, i) => addDaysDateOnly(referenceToday, i - 6));

        res.json({
            ...result,
            habitSummary: {
                habitId,
                completedToday: dateSet.has(referenceToday),
                currentStreak,
                longestStreak,
                last7Days: last7Dates.map((d) => ({
                    date: d,
                    completed: dateSet.has(d),
                })),
            },
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            res.status(400).json({ error: error.issues[0]?.message || 'Invalid completion payload' });
            return;
        }
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            res.status(200).json({ completed: true });
            return;
        }
        console.error('Toggle completion error:', error);
        res.status(500).json({ error: 'Unable to toggle completion' });
    }
};

export const getCompletions = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { date, start, end } = req.query;

        if (typeof start === 'string' && typeof end === 'string') {
            if (!isValidDateOnly(start) || !isValidDateOnly(end)) {
                res.status(400).json({ error: 'start and end must be valid YYYY-MM-DD dates' });
                return;
            }
            if (start > end) {
                res.status(400).json({ error: 'start date must be on or before end date' });
                return;
            }

            const completions = await prisma.completion.findMany({
                where: {
                    userId: req.user!.id,
                    date: {
                        gte: parseDateOnlyUTC(start),
                        lte: parseDateOnlyUTC(end),
                    },
                },
                select: {
                    habitId: true,
                    date: true,
                },
            });

            res.json(
                completions.map((c) => ({
                    habitId: c.habitId,
                    date: toDateOnlyString(c.date),
                }))
            );
            return;
        }

        if (!date || typeof date !== 'string' || !isValidDateOnly(date)) {
            res.status(400).json({ error: 'Valid date query parameter (YYYY-MM-DD) is required' });
            return;
        }

        const dateObj = parseDateOnlyUTC(date);
        const completions = await prisma.completion.findMany({
            where: {
                userId: req.user!.id,
                date: dateObj,
            },
            select: {
                habitId: true,
            },
        });

        res.json(completions.map((c) => c.habitId));
    } catch (error) {
        console.error('Get completions error:', error);
        res.status(500).json({ error: 'Unable to fetch completions' });
    }
};

export const getWeeklyCompletions = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const requestedDate = typeof req.query.date === 'string' ? req.query.date : getLocalTodayString();
        if (!isValidDateOnly(requestedDate)) {
            res.status(400).json({ error: 'Invalid date query parameter (expected YYYY-MM-DD)' });
            return;
        }

        const mondayStr = getMondayOfWeekDateOnly(requestedDate);
        const sundayStr = addDaysDateOnly(mondayStr, 6);

        const completions = await prisma.completion.findMany({
            where: {
                userId: req.user!.id,
                date: {
                    gte: parseDateOnlyUTC(mondayStr),
                    lte: parseDateOnlyUTC(sundayStr),
                },
            },
            select: {
                habitId: true,
                date: true,
            },
        });

        res.json(
            completions.map((c) => ({
                habitId: c.habitId,
                date: toDateOnlyString(c.date),
            }))
        );
    } catch (error) {
        console.error('Get weekly completions error:', error);
        res.status(500).json({ error: 'Unable to fetch weekly completions' });
    }
};
