import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { startOfYear, endOfYear, subDays, startOfDay, endOfDay, format, startOfMonth, endOfMonth, differenceInCalendarMonths, startOfWeek, differenceInCalendarWeeks } from 'date-fns';

const prisma = new PrismaClient();

interface AuthRequest extends Request {
    user?: {
        id: string;
    };
}

export const getHabitStats = async (req: AuthRequest, res: Response) => {
    try {
        const id = req.params.id as string;
        const userId = req.user!.id;

        const habit = await prisma.habit.findUnique({ where: { id } });
        if (!habit || habit.userId !== userId) {
            res.status(404).json({ error: 'Habit not found' });
            return;
        }

        const completions = await prisma.completion.findMany({
            where: { habitId: id },
            orderBy: { date: 'desc' },
        });

        // 1. Total completions
        const totalCompletions = completions.length;

        // 2. Current streak
        let currentStreak = 0;
        const today = startOfDay(new Date());
        const yesterday = subDays(today, 1);

        // Check if completed today or yesterday to maintain streak
        let lastCompletionDate: Date | null = null;

        if (completions.length > 0) {
            const mostRecent = completions[0].date;
            if (mostRecent.getTime() === today.getTime() || mostRecent.getTime() === yesterday.getTime()) {
                // Streak is active
                let checkDate = mostRecent;
                for (const completion of completions) {
                    if (completion.date.getTime() === checkDate.getTime()) {
                        currentStreak++;
                        lastCompletionDate = checkDate;
                        checkDate = subDays(checkDate, 1);
                    } else if (completion.date.getTime() > checkDate.getTime()) {
                        // Duplicate or future date, ignore
                        continue;
                    } else {
                        // Break in streak
                        break;
                    }
                }
            }
        }

        // 3. Success rate (this month? all time? Let's do all time for now)
        // For simplicity, let's just return raw counts and calculating complicated rates in frontend or separate call if needed.
        // Grid overview shows stats.

        const createdAt = habit.createdAt;
        const daysSinceCreation = Math.max(1, Math.floor((new Date().getTime() - new Date(createdAt).getTime()) / (1000 * 60 * 60 * 24)));
        const successRate = Math.min(100, Math.round((totalCompletions / daysSinceCreation) * 100));

        res.json({
            totalCompletions,
            currentStreak,
            successRate,
            longestStreak: 0, // Todo: calculate longest streak
        });

    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
};

export const getHeatmap = async (req: AuthRequest, res: Response) => {
    try {
        const id = req.params.id as string;
        const userId = req.user!.id;
        // defaults to current year
        const now = new Date();
        const start = startOfYear(now);
        const end = endOfYear(now);

        const completions = await prisma.completion.findMany({
            where: {
                habitId: id,
                date: {
                    gte: start,
                    lte: end
                }
            }
        });

        // Format for heatmap: { "2023-01-01": 1, ... }
        const data: Record<string, number> = {};
        completions.forEach((c: any) => {
            const dateStr = format(c.date, 'yyyy-MM-dd');
            data[dateStr] = (data[dateStr] || 0) + 1;
        });

        res.json(data);
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
};



export const getOverview = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user!.id;
        const habits = await prisma.habit.findMany({ where: { userId } });
        const completions = await prisma.completion.findMany({
            where: {
                habit: { userId },
            },
            include: { habit: true }
        });

        // 1. Total Active Habits
        const activeHabitsCount = habits.filter((h: any) => h.isActive).length;

        // 2. Total Completions (This Month)
        const startOfCurrentMonth = startOfMonth(new Date());
        const endOfCurrentMonth = endOfMonth(new Date());

        const totalCompletions = completions.filter((c: any) =>
            c.date >= startOfCurrentMonth && c.date <= endOfCurrentMonth
        ).length;

        // 3. Overall Success Rate (Focus Score) - Monthly Consistency
        const today = endOfDay(new Date());
        // For monthly consistency, let's look at the current month so far compared to potential

        // We use the range from start of month to today for the calculation
        const daysInMonthSoFar = Math.floor((today.getTime() - startOfCurrentMonth.getTime()) / (1000 * 60 * 60 * 24)) + 1;

        const completionsThisMonth = totalCompletions; // We already calculated this above

        const totalPossibleCompletionsThisMonth = activeHabitsCount * daysInMonthSoFar;
        const focusScore = totalPossibleCompletionsThisMonth > 0
            ? Math.round((completionsThisMonth / totalPossibleCompletionsThisMonth) * 100)
            : 0;

        // 4. Activity Chart Data (Last 30 Days)
        const last30DaysStart = startOfDay(subDays(today, 29));
        const activityMap = new Map<string, number>();

        // Initialize map with 0s
        for (let i = 0; i < 30; i++) {
            const d = subDays(today, i);
            activityMap.set(format(d, 'yyyy-MM-dd'), 0);
        }

        completions.forEach((c: any) => {
            if (c.date >= last30DaysStart && c.date <= today) {
                const dateStr = format(c.date, 'yyyy-MM-dd');
                if (activityMap.has(dateStr)) {
                    activityMap.set(dateStr, activityMap.get(dateStr)! + 1);
                }
            }
        });

        // Convert to array and reverse to show oldest to newest
        const recentActivity = Array.from(activityMap.entries())
            .map(([date, count]) => ({ date, count }))
            .reverse();

        // 5. Heatmap Data (Current Year)
        const yearStart = startOfYear(today);
        const yearEnd = endOfYear(today);
        const heatmapData: Record<string, number> = {};

        completions.forEach((c: any) => {
            if (c.date >= yearStart && c.date <= yearEnd) {
                const dateStr = format(c.date, 'yyyy-MM-dd');
                heatmapData[dateStr] = (heatmapData[dateStr] || 0) + 1;
            }
        });

        res.json({
            activeHabits: activeHabitsCount,
            totalCompletions,
            focusScore,
            recentActivity,
            heatmapData
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
};

export const getCohortRetention = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user!.id;
        const habits = await prisma.habit.findMany({ where: { userId } });
        const completions = await prisma.completion.findMany({
            where: { habit: { userId } }
        });

        const now = new Date();

        // 1. Calculate Monthly Cohorts
        const monthlyCohortsMap = new Map<string, { size: number; activeByPeriod: number[]; timestamp: number }>();
        const startOfCurrentMonth = startOfMonth(now);

        habits.forEach(habit => {
            const startMonth = startOfMonth(new Date(habit.createdAt));
            const monthStr = format(startMonth, 'MMM yyyy');
            const maxElapsed = differenceInCalendarMonths(startOfCurrentMonth, startMonth);

            if (!monthlyCohortsMap.has(monthStr)) {
                monthlyCohortsMap.set(monthStr, {
                    size: 0,
                    activeByPeriod: Array.from({ length: 8 }).map(() => 0),
                    timestamp: startMonth.getTime()
                });
            }

            const cohort = monthlyCohortsMap.get(monthStr)!;
            cohort.size++;

            const habitCompletions = completions.filter(c => c.habitId === habit.id);

            for (let p = 0; p < 8; p++) {
                if (p > maxElapsed) continue;

                const hasCompletion = habitCompletions.some(c => {
                    const compMonth = startOfMonth(new Date(c.date));
                    const diff = differenceInCalendarMonths(compMonth, startMonth);
                    return diff === p;
                });

                if (hasCompletion) {
                    cohort.activeByPeriod[p]++;
                }
            }
        });

        // Convert map to sorted list (oldest cohort first)
        const monthlyCohorts = Array.from(monthlyCohortsMap.entries())
            .sort((a, b) => a[1].timestamp - b[1].timestamp)
            .map(([cohort, data]) => {
                const startMonth = new Date(data.timestamp);
                const elapsed = differenceInCalendarMonths(startOfCurrentMonth, startMonth);

                const retention = data.activeByPeriod.map((activeCount, idx) => {
                    if (idx > elapsed) return null;
                    if (data.size === 0) return 0;
                    return Math.round((activeCount / data.size) * 100);
                }).filter(val => val !== null) as number[];

                return {
                    cohort: cohort + ' Cohort',
                    size: data.size,
                    retention
                };
            });

        // 2. Calculate Weekly Cohorts
        const weeklyCohortsMap = new Map<string, { size: number; activeByPeriod: number[]; timestamp: number }>();
        const startOfCurrentWeek = startOfWeek(now, { weekStartsOn: 1 });

        habits.forEach(habit => {
            const startWeek = startOfWeek(new Date(habit.createdAt), { weekStartsOn: 1 });
            const weekStr = `Week ${format(startWeek, 'w')} Start`;
            const maxElapsed = differenceInCalendarWeeks(startOfCurrentWeek, startWeek, { weekStartsOn: 1 });

            if (!weeklyCohortsMap.has(weekStr)) {
                weeklyCohortsMap.set(weekStr, {
                    size: 0,
                    activeByPeriod: Array.from({ length: 8 }).map(() => 0),
                    timestamp: startWeek.getTime()
                });
            }

            const cohort = weeklyCohortsMap.get(weekStr)!;
            cohort.size++;

            const habitCompletions = completions.filter(c => c.habitId === habit.id);

            for (let p = 0; p < 8; p++) {
                if (p > maxElapsed) continue;

                const hasCompletion = habitCompletions.some(c => {
                    const compWeek = startOfWeek(new Date(c.date), { weekStartsOn: 1 });
                    const diff = differenceInCalendarWeeks(compWeek, startWeek, { weekStartsOn: 1 });
                    return diff === p;
                });

                if (hasCompletion) {
                    cohort.activeByPeriod[p]++;
                }
            }
        });

        // Convert map to sorted list (oldest cohort first)
        const weeklyCohorts = Array.from(weeklyCohortsMap.entries())
            .sort((a, b) => a[1].timestamp - b[1].timestamp)
            .map(([cohort, data]) => {
                const startWeek = new Date(data.timestamp);
                const elapsed = differenceInCalendarWeeks(startOfCurrentWeek, startWeek, { weekStartsOn: 1 });

                const retention = data.activeByPeriod.map((activeCount, idx) => {
                    if (idx > elapsed) return null;
                    if (data.size === 0) return 0;
                    return Math.round((activeCount / data.size) * 100);
                }).filter(val => val !== null) as number[];

                return {
                    cohort,
                    size: data.size,
                    retention
                };
            });

        res.json({ monthlyCohorts, weeklyCohorts });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
};
