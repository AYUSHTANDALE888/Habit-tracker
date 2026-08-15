import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { startOfDay, endOfDay, subDays, startOfWeek, endOfWeek } from 'date-fns';

const prisma = new PrismaClient();

interface AuthRequest extends Request {
    user?: {
        id: string;
    };
}

const completionSchema = z.object({
    habitId: z.string(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), // YYYY-MM-DD
});

export const toggleCompletion = async (req: AuthRequest, res: Response) => {
    try {
        const { habitId, date } = completionSchema.parse(req.body);
        const dateObj = new Date(date);

        // Check if habit belongs to user
        const habit = await prisma.habit.findUnique({ where: { id: habitId } });
        if (!habit || habit.userId !== req.user!.id) {
            res.status(404).json({ error: 'Habit not found' });
            return;
        }

        // Check if completion exists
        const existingCompletion = await prisma.completion.findFirst({
            where: {
                habitId,
                date: dateObj,
            },
        });

        if (existingCompletion) {
            // Toggle off (delete)
            await prisma.completion.delete({ where: { id: existingCompletion.id } });
            res.json({ completed: false });
        } else {
            // Toggle on (create)
            await prisma.completion.create({
                data: {
                    habitId,
                    userId: req.user!.id,
                    date: dateObj,
                }
            });
            res.json({ completed: true });
        }

    } catch (error) {
        if (error instanceof z.ZodError) {
            res.status(400).json({ error: error.issues });
        } else {
            console.error(error);
            res.status(500).json({ error: 'Server error' });
        }
    }
};

export const getCompletions = async (req: AuthRequest, res: Response) => {
    try {
        const { date } = req.query;
        if (!date || typeof date !== 'string') {
            res.status(400).json({ error: 'Date required (YYYY-MM-DD)' });
            return;
        }

        const dateObj = new Date(date);
        const completions = await prisma.completion.findMany({
            where: {
                userId: req.user!.id,
                date: dateObj
            },
            select: {
                habitId: true
            }
        });

        res.json(completions.map((c: any) => c.habitId));
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
};

export const getWeeklyCompletions = async (req: AuthRequest, res: Response) => {
    try {
        const today = new Date();
        const start = startOfWeek(today, { weekStartsOn: 1 }); // Monday
        const end = endOfWeek(today, { weekStartsOn: 1 }); // Sunday

        const completions = await prisma.completion.findMany({
            where: {
                userId: req.user!.id,
                date: {
                    gte: start,
                    lte: end
                }
            },
            select: {
                habitId: true,
                date: true
            }
        });

        res.json(completions);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
};
