import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';

const prisma = new PrismaClient();

const habitSchema = z.object({
    name: z.string().min(1).max(50),
    icon: z.string().optional(),
    color: z.string().optional(),
});

interface AuthRequest extends Request {
    user?: {
        id: string;
    };
}

export const getHabits = async (req: AuthRequest, res: Response) => {
    try {
        const habits = await prisma.habit.findMany({
            where: { userId: req.user!.id, isActive: true },
            orderBy: { createdAt: 'desc' },
        });
        res.json(habits);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
};

export const createHabit = async (req: AuthRequest, res: Response) => {
    try {
        const { name, icon, color } = habitSchema.parse(req.body);
        const habit = await prisma.habit.create({
            data: {
                userId: req.user!.id,
                name,
                icon,
                color,
            },
        });
        res.status(201).json(habit);
    } catch (error) {
        if (error instanceof z.ZodError) {
            res.status(400).json({ error: error.issues });
        } else {
            console.error(error);
            res.status(500).json({ error: 'Server error' });
        }
    }
};

export const updateHabit = async (req: AuthRequest, res: Response) => {
    try {
        const id = req.params.id as string;
        const { name, icon, color } = habitSchema.partial().parse(req.body);

        const habit = await prisma.habit.findUnique({ where: { id } });
        if (!habit || habit.userId !== req.user!.id) {
            res.status(404).json({ error: 'Habit not found' });
            return;
        }

        const updatedHabit = await prisma.habit.update({
            where: { id },
            data: { name, icon, color },
        });
        res.json(updatedHabit);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
};

export const deleteHabit = async (req: AuthRequest, res: Response) => {
    try {
        const id = req.params.id as string;
        const habit = await prisma.habit.findUnique({ where: { id } });

        if (!habit || habit.userId !== req.user!.id) {
            res.status(404).json({ error: 'Habit not found' });
            return;
        }

        // Hard delete all associated completions first to avoid foreign key violations
        await prisma.completion.deleteMany({ where: { habitId: id } });
        // Hard delete the habit
        await prisma.habit.delete({ where: { id } });
        
        res.json({ message: 'Habit deleted successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
};
