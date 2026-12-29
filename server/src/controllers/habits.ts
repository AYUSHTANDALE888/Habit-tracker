import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';

const uuidParamSchema = z.string().uuid('Invalid habit ID');

const habitSchema = z.object({
    name: z
        .string()
        .trim()
        .min(1, 'Habit name is required')
        .max(80, 'Habit name must be 80 characters or fewer'),
    icon: z.string().trim().max(32).optional(),
    color: z
        .string()
        .trim()
        .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a valid 6-digit hex code')
        .optional(),
    isActive: z.boolean().optional(),
});

export const getHabits = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const statusParam = typeof req.query.status === 'string' ? req.query.status : 'active';
        if (statusParam !== 'active' && statusParam !== 'archived' && statusParam !== 'all') {
            res.status(400).json({ error: 'Invalid status filter (expected active, archived, or all)' });
            return;
        }

        const isActiveFilter =
            statusParam === 'all' ? undefined : statusParam === 'active' ? true : false;

        const habits = await prisma.habit.findMany({
            where: {
                userId: req.user!.id,
                ...(isActiveFilter !== undefined && { isActive: isActiveFilter }),
            },
            orderBy: { createdAt: 'desc' },
        });
        res.json(habits);
    } catch (error) {
        console.error('Get habits error:', error);
        res.status(500).json({ error: 'Unable to load habits' });
    }
};

export const getHabitById = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const parsedId = uuidParamSchema.safeParse(req.params.id);
        if (!parsedId.success) {
            res.status(400).json({ error: 'Invalid habit ID' });
            return;
        }

        const habit = await prisma.habit.findUnique({ where: { id: parsedId.data } });

        if (!habit || habit.userId !== req.user!.id) {
            res.status(404).json({ error: 'Habit not found' });
            return;
        }

        res.json(habit);
    } catch (error) {
        console.error('Get habit by id error:', error);
        res.status(500).json({ error: 'Unable to load habit' });
    }
};

export const createHabit = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { name, icon, color } = habitSchema.parse(req.body);
        const habit = await prisma.habit.create({
            data: {
                userId: req.user!.id,
                name,
                icon: icon || null,
                color: color || null,
            },
        });
        res.status(201).json(habit);
    } catch (error) {
        if (error instanceof z.ZodError) {
            res.status(400).json({ error: error.issues[0]?.message || 'Invalid habit payload' });
            return;
        }
        console.error('Create habit error:', error);
        res.status(500).json({ error: 'Unable to create habit' });
    }
};

export const updateHabit = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const parsedId = uuidParamSchema.safeParse(req.params.id);
        if (!parsedId.success) {
            res.status(400).json({ error: 'Invalid habit ID' });
            return;
        }
        const id = parsedId.data;
        const parsed = habitSchema.partial().parse(req.body);

        const habit = await prisma.habit.findUnique({ where: { id } });
        if (!habit || habit.userId !== req.user!.id) {
            res.status(404).json({ error: 'Habit not found' });
            return;
        }

        const updatedHabit = await prisma.habit.update({
            where: { id },
            data: {
                ...(parsed.name !== undefined && { name: parsed.name }),
                ...(parsed.icon !== undefined && { icon: parsed.icon || null }),
                ...(parsed.color !== undefined && { color: parsed.color || null }),
                ...(parsed.isActive !== undefined && { isActive: parsed.isActive }),
            },
        });
        res.json(updatedHabit);
    } catch (error) {
        if (error instanceof z.ZodError) {
            res.status(400).json({ error: error.issues[0]?.message || 'Invalid habit update' });
            return;
        }
        console.error('Update habit error:', error);
        res.status(500).json({ error: 'Unable to update habit' });
    }
};

export const deleteHabit = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const parsedId = uuidParamSchema.safeParse(req.params.id);
        if (!parsedId.success) {
            res.status(400).json({ error: 'Invalid habit ID' });
            return;
        }
        const id = parsedId.data;

        const habit = await prisma.habit.findUnique({ where: { id } });
        if (!habit || habit.userId !== req.user!.id) {
            res.status(404).json({ error: 'Habit not found' });
            return;
        }

        await prisma.$transaction([
            prisma.completion.deleteMany({ where: { habitId: id, userId: req.user!.id } }),
            prisma.habit.delete({ where: { id } }),
        ]);

        res.json({ message: 'Habit deleted successfully' });
    } catch (error) {
        console.error('Delete habit error:', error);
        res.status(500).json({ error: 'Unable to delete habit' });
    }
};
