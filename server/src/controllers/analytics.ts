import { Response } from 'express';
import { format, startOfMonth, startOfWeek, differenceInCalendarMonths, differenceInCalendarWeeks } from 'date-fns';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import {
    addDaysDateOnly,
    computeStreaksFromDateStrings,
    diffCalendarDaysInclusive,
    getLocalTodayString,
    getStartOfMonthDateOnly,
    getStartOfYearDateOnly,
    isValidDateOnly,
    parseDateOnlyUTC,
    toDateOnlyString,
} from '../lib/dates';

function resolveTodayParam(rawToday: unknown): string | null {
    if (rawToday === undefined) {
        return getLocalTodayString();
    }
    if (typeof rawToday === 'string' && isValidDateOnly(rawToday)) {
        return rawToday;
    }
    return null;
}

export const getHabitStats = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const id = req.params.id as string;
        const userId = req.user!.id;
        const todayStr = resolveTodayParam(req.query.today);
        if (!todayStr) {
            res.status(400).json({ error: 'Invalid today query parameter (expected YYYY-MM-DD)' });
            return;
        }

        const habit = await prisma.habit.findUnique({ where: { id } });
        if (!habit || habit.userId !== userId) {
            res.status(404).json({ error: 'Habit not found' });
            return;
        }

        const completions = await prisma.completion.findMany({
            where: { habitId: id, userId },
            orderBy: { date: 'desc' },
        });

        const uniqueDates = Array.from(new Set(completions.map((c) => toDateOnlyString(c.date))));
        const totalCompletions = uniqueDates.length;
        const { currentStreak, longestStreak } = computeStreaksFromDateStrings(uniqueDates, todayStr);

        const createdDateStr = toDateOnlyString(habit.createdAt);
        const daysSinceCreation = Math.max(1, diffCalendarDaysInclusive(createdDateStr, todayStr));
        const successRate = Math.min(100, Math.round((totalCompletions / daysSinceCreation) * 100));

        res.json({
            totalCompletions,
            currentStreak,
            longestStreak,
            successRate,
        });
    } catch (error) {
        console.error('Get habit stats error:', error);
        res.status(500).json({ error: 'Unable to load habit statistics' });
    }
};

export const getHeatmap = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const id = req.params.id as string;
        const userId = req.user!.id;
        const todayStr = resolveTodayParam(req.query.today);
        if (!todayStr) {
            res.status(400).json({ error: 'Invalid today query parameter (expected YYYY-MM-DD)' });
            return;
        }

        const habit = await prisma.habit.findUnique({ where: { id } });
        if (!habit || habit.userId !== userId) {
            res.status(404).json({ error: 'Habit not found' });
            return;
        }

        const startStr = addDaysDateOnly(todayStr, -111); // Full 16-week rolling window
        const yearStartStr = getStartOfYearDateOnly(todayStr);
        const effectiveStart = startStr < yearStartStr ? startStr : yearStartStr;

        const completions = await prisma.completion.findMany({
            where: {
                habitId: id,
                userId,
                date: {
                    gte: parseDateOnlyUTC(effectiveStart),
                    lte: parseDateOnlyUTC(todayStr),
                },
            },
        });

        const data: Record<string, number> = {};
        completions.forEach((c) => {
            const dateStr = toDateOnlyString(c.date);
            data[dateStr] = (data[dateStr] || 0) + 1;
        });

        res.json(data);
    } catch (error) {
        console.error('Get habit heatmap error:', error);
        res.status(500).json({ error: 'Unable to load habit heatmap' });
    }
};

export const getLedgerSummary = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user!.id;
        const todayStr = resolveTodayParam(req.query.today);
        if (!todayStr) {
            res.status(400).json({ error: 'Invalid today query parameter (expected YYYY-MM-DD)' });
            return;
        }

        const last7Dates = Array.from({ length: 7 }, (_, i) => addDaysDateOnly(todayStr, i - 6));

        const [habits, completions] = await Promise.all([
            prisma.habit.findMany({
                where: { userId, isActive: true },
                orderBy: { createdAt: 'desc' },
            }),
            prisma.completion.findMany({
                where: { userId },
                select: { habitId: true, date: true },
            }),
        ]);

        const datesByHabit = new Map<string, Set<string>>();
        for (const c of completions) {
            const dateStr = toDateOnlyString(c.date);
            let set = datesByHabit.get(c.habitId);
            if (!set) {
                set = new Set<string>();
                datesByHabit.set(c.habitId, set);
            }
            set.add(dateStr);
        }

        let completedToday = 0;
        let bestActiveStreak = 0;
        let sevenDayCompletions = 0;

        const habitSummaries = habits.map((habit) => {
            const dateSet = datesByHabit.get(habit.id) ?? new Set<string>();
            const dateList = Array.from(dateSet);
            const { currentStreak, longestStreak } = computeStreaksFromDateStrings(dateList, todayStr);
            const completedForToday = dateSet.has(todayStr);

            if (completedForToday) {
                completedToday += 1;
            }
            if (currentStreak > bestActiveStreak) {
                bestActiveStreak = currentStreak;
            }

            const last7Days = last7Dates.map((d) => {
                const done = dateSet.has(d);
                if (done) {
                    sevenDayCompletions += 1;
                }
                return { date: d, completed: done };
            });

            return {
                habitId: habit.id,
                completedToday: completedForToday,
                currentStreak,
                longestStreak,
                last7Days,
            };
        });

        const totalPossible7Days = habits.length * 7;
        const sevenDayConsistency =
            totalPossible7Days > 0 ? Math.round((sevenDayCompletions / totalPossible7Days) * 100) : 0;

        res.json({
            today: todayStr,
            activeHabits: habits.length,
            completedToday,
            bestActiveStreak,
            sevenDayConsistency,
            habits: habitSummaries,
        });
    } catch (error) {
        console.error('Get ledger summary error:', error);
        res.status(500).json({ error: 'Unable to load ledger summary' });
    }
};

export const getOverview = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user!.id;
        const todayStr = resolveTodayParam(req.query.today);
        if (!todayStr) {
            res.status(400).json({ error: 'Invalid today query parameter (expected YYYY-MM-DD)' });
            return;
        }

        const [habits, completions] = await Promise.all([
            prisma.habit.findMany({ where: { userId } }),
            prisma.completion.findMany({
                where: { userId },
                select: { habitId: true, date: true },
            }),
        ]);

        const activeHabitsCount = habits.filter((h) => h.isActive).length;

        const monthStartStr = getStartOfMonthDateOnly(todayStr);
        const daysInMonthSoFar = Math.max(1, diffCalendarDaysInclusive(monthStartStr, todayStr));

        const completionDates = completions.map((c) => toDateOnlyString(c.date));
        const monthlyCompletions = completionDates.filter(
            (d) => d >= monthStartStr && d <= todayStr
        ).length;

        const totalPossibleThisMonth = activeHabitsCount * daysInMonthSoFar;
        const focusScore =
            totalPossibleThisMonth > 0
                ? Math.min(100, Math.round((monthlyCompletions / totalPossibleThisMonth) * 100))
                : 0;

        // Last 30 days activity ending todayStr
        const activityMap = new Map<string, number>();
        for (let i = 29; i >= 0; i--) {
            activityMap.set(addDaysDateOnly(todayStr, -i), 0);
        }

        const thirtyDaysStartStr = addDaysDateOnly(todayStr, -29);
        for (const dateStr of completionDates) {
            if (dateStr >= thirtyDaysStartStr && dateStr <= todayStr) {
                activityMap.set(dateStr, (activityMap.get(dateStr) || 0) + 1);
            }
        }

        const recentActivity = Array.from(activityMap.entries()).map(([date, count]) => ({
            date,
            count,
        }));

        // Heatmap covering at least the last 16 weeks (112 days) and current year
        const sixteenWeeksStartStr = addDaysDateOnly(todayStr, -111);
        const yearStartStr = getStartOfYearDateOnly(todayStr);
        const heatmapStartStr = sixteenWeeksStartStr < yearStartStr ? sixteenWeeksStartStr : yearStartStr;

        const heatmapData: Record<string, number> = {};
        for (const dateStr of completionDates) {
            if (dateStr >= heatmapStartStr && dateStr <= todayStr) {
                heatmapData[dateStr] = (heatmapData[dateStr] || 0) + 1;
            }
        }

        res.json({
            today: todayStr,
            activeHabits: activeHabitsCount,
            totalCompletions: monthlyCompletions,
            allTimeCompletions: completions.length,
            focusScore,
            recentActivity,
            heatmapData,
        });
    } catch (error) {
        console.error('Get overview error:', error);
        res.status(500).json({ error: 'Unable to load analytics overview' });
    }
};

export const getCohortRetention = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user!.id;
        const [habits, completions] = await Promise.all([
            prisma.habit.findMany({ where: { userId } }),
            prisma.completion.findMany({ where: { userId } }),
        ]);

        const now = new Date();
        const monthlyCohortsMap = new Map<string, { size: number; activeByPeriod: number[]; timestamp: number }>();
        const startOfCurrentMonth = startOfMonth(now);

        habits.forEach((habit) => {
            const createdDate = parseDateOnlyUTC(toDateOnlyString(habit.createdAt));
            const startMonth = startOfMonth(new Date(createdDate.getUTCFullYear(), createdDate.getUTCMonth(), 1));
            const monthStr = format(startMonth, 'MMM yyyy');
            const maxElapsed = differenceInCalendarMonths(startOfCurrentMonth, startMonth);

            if (!monthlyCohortsMap.has(monthStr)) {
                monthlyCohortsMap.set(monthStr, {
                    size: 0,
                    activeByPeriod: Array.from({ length: 8 }, () => 0),
                    timestamp: startMonth.getTime(),
                });
            }

            const cohort = monthlyCohortsMap.get(monthStr)!;
            cohort.size++;

            const habitCompletions = completions.filter((c) => c.habitId === habit.id);

            for (let p = 0; p < 8; p++) {
                if (p > maxElapsed) continue;
                const hasCompletion = habitCompletions.some((c) => {
                    const compStr = toDateOnlyString(c.date);
                    const [cy, cm] = compStr.split('-').map(Number);
                    const compMonth = new Date(cy, cm - 1, 1);
                    return differenceInCalendarMonths(compMonth, startMonth) === p;
                });
                if (hasCompletion) {
                    cohort.activeByPeriod[p]++;
                }
            }
        });

        const monthlyCohorts = Array.from(monthlyCohortsMap.entries())
            .sort((a, b) => a[1].timestamp - b[1].timestamp)
            .map(([cohort, data]) => {
                const startMonth = new Date(data.timestamp);
                const elapsed = differenceInCalendarMonths(startOfCurrentMonth, startMonth);
                const retention = data.activeByPeriod
                    .map((activeCount, idx) => {
                        if (idx > elapsed) return null;
                        if (data.size === 0) return 0;
                        return Math.round((activeCount / data.size) * 100);
                    })
                    .filter((val): val is number => val !== null);

                return {
                    cohort: `${cohort} Cohort`,
                    size: data.size,
                    retention,
                };
            });

        const weeklyCohortsMap = new Map<string, { size: number; activeByPeriod: number[]; timestamp: number }>();
        const startOfCurrentWeek = startOfWeek(now, { weekStartsOn: 1 });

        habits.forEach((habit) => {
            const createdStr = toDateOnlyString(habit.createdAt);
            const [hy, hm, hd] = createdStr.split('-').map(Number);
            const startWeek = startOfWeek(new Date(hy, hm - 1, hd), { weekStartsOn: 1 });
            const weekStr = `Week ${format(startWeek, 'w')} (${format(startWeek, 'MMM d')})`;
            const maxElapsed = differenceInCalendarWeeks(startOfCurrentWeek, startWeek, { weekStartsOn: 1 });

            if (!weeklyCohortsMap.has(weekStr)) {
                weeklyCohortsMap.set(weekStr, {
                    size: 0,
                    activeByPeriod: Array.from({ length: 8 }, () => 0),
                    timestamp: startWeek.getTime(),
                });
            }

            const cohort = weeklyCohortsMap.get(weekStr)!;
            cohort.size++;

            const habitCompletions = completions.filter((c) => c.habitId === habit.id);

            for (let p = 0; p < 8; p++) {
                if (p > maxElapsed) continue;
                const hasCompletion = habitCompletions.some((c) => {
                    const compStr = toDateOnlyString(c.date);
                    const [cy, cm, cd] = compStr.split('-').map(Number);
                    const compWeek = startOfWeek(new Date(cy, cm - 1, cd), { weekStartsOn: 1 });
                    return differenceInCalendarWeeks(compWeek, startWeek, { weekStartsOn: 1 }) === p;
                });
                if (hasCompletion) {
                    cohort.activeByPeriod[p]++;
                }
            }
        });

        const weeklyCohorts = Array.from(weeklyCohortsMap.entries())
            .sort((a, b) => a[1].timestamp - b[1].timestamp)
            .map(([cohort, data]) => {
                const startWeek = new Date(data.timestamp);
                const elapsed = differenceInCalendarWeeks(startOfCurrentWeek, startWeek, { weekStartsOn: 1 });
                const retention = data.activeByPeriod
                    .map((activeCount, idx) => {
                        if (idx > elapsed) return null;
                        if (data.size === 0) return 0;
                        return Math.round((activeCount / data.size) * 100);
                    })
                    .filter((val): val is number => val !== null);

                return {
                    cohort,
                    size: data.size,
                    retention,
                };
            });

        res.json({ monthlyCohorts, weeklyCohorts });
    } catch (error) {
        console.error('Get cohort retention error:', error);
        res.status(500).json({ error: 'Unable to calculate cohort retention' });
    }
};

export const getProfileActivity = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.user!.id;
        const todayStr = resolveTodayParam(req.query.today);
        if (!todayStr) {
            res.status(400).json({ error: 'Invalid today query parameter (expected YYYY-MM-DD)' });
            return;
        }

        const [habits, completions] = await Promise.all([
            prisma.habit.findMany({
                where: { userId },
                orderBy: { createdAt: 'desc' },
            }),
            prisma.completion.findMany({
                where: { userId },
                include: { habit: { select: { name: true, isActive: true } } },
                orderBy: { completedAt: 'desc' },
            }),
        ]);

        const totalHabitsCreated = habits.length;
        const activeHabitsList = habits.filter((h) => h.isActive);
        const activeHabitsCount = activeHabitsList.length;
        const totalCompletions = completions.length;

        const datesByHabit = new Map<string, string[]>();
        for (const c of completions) {
            const dateStr = toDateOnlyString(c.date);
            const list = datesByHabit.get(c.habitId);
            if (list) {
                list.push(dateStr);
            } else {
                datesByHabit.set(c.habitId, [dateStr]);
            }
        }

        let bestRecordedStreak = 0;
        for (const habit of habits) {
            const habitDates = datesByHabit.get(habit.id) ?? [];
            const { longestStreak } = computeStreaksFromDateStrings(habitDates, todayStr);
            if (longestStreak > bestRecordedStreak) {
                bestRecordedStreak = longestStreak;
            }
        }

        // Overall consistency across active habits since each habit's creation date
        let activeCompletionsSum = 0;
        let activePossibleDaysSum = 0;
        for (const habit of activeHabitsList) {
            const createdDateStr = toDateOnlyString(habit.createdAt);
            const effectiveDays = Math.max(1, diffCalendarDaysInclusive(createdDateStr, todayStr));
            const uniqueDates = new Set(datesByHabit.get(habit.id) ?? []);
            activeCompletionsSum += uniqueDates.size;
            activePossibleDaysSum += effectiveDays;
        }

        const overallConsistency =
            activePossibleDaysSum > 0
                ? Math.min(100, Math.round((activeCompletionsSum / activePossibleDaysSum) * 100))
                : 0;

        type TimelineEvent = {
            id: string;
            type: 'habit_completed' | 'habit_created';
            habitId: string;
            habitName: string;
            timestamp: string;
            date: string;
        };

        const timelineEvents: TimelineEvent[] = [
            ...completions.slice(0, 15).map((c) => ({
                id: `completion-${c.id}`,
                type: 'habit_completed' as const,
                habitId: c.habitId,
                habitName: c.habit.name,
                timestamp: c.completedAt.toISOString(),
                date: toDateOnlyString(c.date),
            })),
            ...habits.slice(0, 15).map((h) => ({
                id: `habit-${h.id}`,
                type: 'habit_created' as const,
                habitId: h.id,
                habitName: h.name,
                timestamp: h.createdAt.toISOString(),
                date: toDateOnlyString(h.createdAt),
            })),
        ]
            .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
            .slice(0, 12);

        res.json({
            summary: {
                totalHabitsCreated,
                activeHabits: activeHabitsCount,
                totalCompletions,
                bestRecordedStreak,
                overallConsistency,
            },
            recentActivity: timelineEvents,
        });
    } catch (error) {
        console.error('Get profile activity error:', error);
        res.status(500).json({ error: 'Unable to load profile activity' });
    }
};
