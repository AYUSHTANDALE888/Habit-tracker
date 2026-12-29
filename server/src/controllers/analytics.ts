import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import {
    addDaysDateOnly,
    computeStreaksFromDateStrings,
    diffCalendarDaysInclusive,
    formatMonthYearUTC,
    formatWeekCohortLabelUTC,
    getLocalTodayString,
    getMondayOfWeekDateOnly,
    getMonthIndex,
    getStartOfMonthDateOnly,
    getStartOfYearDateOnly,
    isValidDateOnly,
    parseDateOnlyUTC,
    parseTzOffsetParam,
    toClientDateOnlyString,
    toDateOnlyString,
} from '../lib/dates';

const uuidParamSchema = z.string().uuid('Invalid habit ID');

function resolveTodayParam(rawToday: unknown): string | null {
    if (rawToday === undefined) {
        return getLocalTodayString();
    }
    if (typeof rawToday === 'string' && isValidDateOnly(rawToday)) {
        return rawToday;
    }
    return null;
}

function resolveTodayAndTz(
    req: Request,
    res: Response
): { todayStr: string; tzOffset: number | undefined } | null {
    const todayStr = resolveTodayParam(req.query.today);
    if (!todayStr) {
        res.status(400).json({ error: 'Invalid today query parameter (expected YYYY-MM-DD)' });
        return null;
    }

    const tzOffset = parseTzOffsetParam(req.query.tzOffset);
    if (tzOffset === null) {
        res.status(400).json({ error: 'Invalid tzOffset query parameter' });
        return null;
    }

    return { todayStr, tzOffset };
}

function getEffectiveCreatedDateStr(
    createdAt: Date,
    todayStr: string,
    tzOffset?: number
): string {
    const createdStr = toClientDateOnlyString(createdAt, tzOffset);
    return createdStr > todayStr ? todayStr : createdStr;
}

function computeCreationAwareConsistency(
    habits: Array<{ id: string; createdAt: Date }>,
    datesByHabit: Map<string, Set<string>>,
    rangeStartStr: string,
    rangeEndStr: string,
    todayStr: string,
    tzOffset?: number
): { completions: number; possible: number; consistency: number } {
    let completions = 0;
    let possible = 0;

    for (const habit of habits) {
        const createdStr = getEffectiveCreatedDateStr(habit.createdAt, todayStr, tzOffset);
        if (createdStr > rangeEndStr) {
            continue;
        }

        const eligibleStart = createdStr > rangeStartStr ? createdStr : rangeStartStr;
        const possibleDays = Math.max(0, diffCalendarDaysInclusive(eligibleStart, rangeEndStr));
        possible += possibleDays;

        const dateSet = datesByHabit.get(habit.id);
        if (!dateSet) continue;

        let habitCount = 0;
        for (const d of dateSet) {
            if (d >= rangeStartStr && d <= rangeEndStr) {
                habitCount += 1;
            }
        }
        completions += habitCount;
    }

    const consistency =
        possible > 0 ? Math.min(100, Math.round((completions / possible) * 100)) : 0;

    return { completions, possible, consistency };
}

export const getHabitStats = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const parsedId = uuidParamSchema.safeParse(req.params.id);
        if (!parsedId.success) {
            res.status(400).json({ error: 'Invalid habit ID' });
            return;
        }
        const id = parsedId.data;
        const userId = req.user!.id;

        const resolved = resolveTodayAndTz(req, res);
        if (!resolved) return;
        const { todayStr, tzOffset } = resolved;

        const habit = await prisma.habit.findUnique({ where: { id } });
        if (!habit || habit.userId !== userId) {
            res.status(404).json({ error: 'Habit not found' });
            return;
        }

        const completions = await prisma.completion.findMany({
            where: {
                habitId: id,
                userId,
                date: { lte: parseDateOnlyUTC(todayStr) },
            },
            select: { date: true },
            orderBy: { date: 'desc' },
        });

        const uniqueDates = Array.from(new Set(completions.map((c) => toDateOnlyString(c.date))));
        const totalCompletions = uniqueDates.length;
        const { currentStreak, longestStreak } = computeStreaksFromDateStrings(uniqueDates, todayStr);

        const createdDateStr = getEffectiveCreatedDateStr(habit.createdAt, todayStr, tzOffset);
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
        const parsedId = uuidParamSchema.safeParse(req.params.id);
        if (!parsedId.success) {
            res.status(400).json({ error: 'Invalid habit ID' });
            return;
        }
        const id = parsedId.data;
        const userId = req.user!.id;

        const resolved = resolveTodayAndTz(req, res);
        if (!resolved) return;
        const { todayStr } = resolved;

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
            select: { date: true },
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
        const resolved = resolveTodayAndTz(req, res);
        if (!resolved) return;
        const { todayStr, tzOffset } = resolved;

        const last7Dates = Array.from({ length: 7 }, (_, i) => addDaysDateOnly(todayStr, i - 6));

        const [habits, completions] = await Promise.all([
            prisma.habit.findMany({
                where: { userId, isActive: true },
                orderBy: { createdAt: 'desc' },
            }),
            prisma.completion.findMany({
                where: {
                    userId,
                    habit: { isActive: true },
                    date: { lte: parseDateOnlyUTC(todayStr) },
                },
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

            const last7Days = last7Dates.map((d) => ({
                date: d,
                completed: dateSet.has(d),
            }));

            return {
                habitId: habit.id,
                completedToday: completedForToday,
                currentStreak,
                longestStreak,
                last7Days,
            };
        });

        const sevenDayStats = computeCreationAwareConsistency(
            habits,
            datesByHabit,
            last7Dates[0],
            todayStr,
            todayStr,
            tzOffset
        );

        res.json({
            today: todayStr,
            activeHabits: habits.length,
            completedToday,
            bestActiveStreak,
            sevenDayConsistency: sevenDayStats.consistency,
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
        const resolved = resolveTodayAndTz(req, res);
        if (!resolved) return;
        const { todayStr, tzOffset } = resolved;

        const monthStartStr = getStartOfMonthDateOnly(todayStr);
        const thirtyDaysStartStr = addDaysDateOnly(todayStr, -29);
        const sixteenWeeksStartStr = addDaysDateOnly(todayStr, -111);
        const yearStartStr = getStartOfYearDateOnly(todayStr);

        let earliestStartStr = monthStartStr;
        if (thirtyDaysStartStr < earliestStartStr) earliestStartStr = thirtyDaysStartStr;
        if (sixteenWeeksStartStr < earliestStartStr) earliestStartStr = sixteenWeeksStartStr;
        if (yearStartStr < earliestStartStr) earliestStartStr = yearStartStr;

        const [activeHabits, boundedActiveCompletions, allTimeCompletions] = await Promise.all([
            prisma.habit.findMany({
                where: { userId, isActive: true },
                select: { id: true, createdAt: true },
            }),
            prisma.completion.findMany({
                where: {
                    userId,
                    habit: { isActive: true },
                    date: {
                        gte: parseDateOnlyUTC(earliestStartStr),
                        lte: parseDateOnlyUTC(todayStr),
                    },
                },
                select: { habitId: true, date: true },
            }),
            prisma.completion.count({
                where: {
                    userId,
                    date: { lte: parseDateOnlyUTC(todayStr) },
                },
            }),
        ]);

        const datesByHabit = new Map<string, Set<string>>();
        const activityMap = new Map<string, number>();
        for (let i = 29; i >= 0; i--) {
            activityMap.set(addDaysDateOnly(todayStr, -i), 0);
        }

        const heatmapStartStr = sixteenWeeksStartStr < yearStartStr ? sixteenWeeksStartStr : yearStartStr;
        const heatmapData: Record<string, number> = {};

        for (const c of boundedActiveCompletions) {
            const dateStr = toDateOnlyString(c.date);

            let set = datesByHabit.get(c.habitId);
            if (!set) {
                set = new Set<string>();
                datesByHabit.set(c.habitId, set);
            }
            set.add(dateStr);

            if (dateStr >= thirtyDaysStartStr && dateStr <= todayStr) {
                activityMap.set(dateStr, (activityMap.get(dateStr) || 0) + 1);
            }
            if (dateStr >= heatmapStartStr && dateStr <= todayStr) {
                heatmapData[dateStr] = (heatmapData[dateStr] || 0) + 1;
            }
        }

        const monthMetrics = computeCreationAwareConsistency(
            activeHabits,
            datesByHabit,
            monthStartStr,
            todayStr,
            todayStr,
            tzOffset
        );
        const sevenDayMetrics = computeCreationAwareConsistency(
            activeHabits,
            datesByHabit,
            addDaysDateOnly(todayStr, -6),
            todayStr,
            todayStr,
            tzOffset
        );
        const fourteenDayMetrics = computeCreationAwareConsistency(
            activeHabits,
            datesByHabit,
            addDaysDateOnly(todayStr, -13),
            todayStr,
            todayStr,
            tzOffset
        );
        const thirtyDayMetrics = computeCreationAwareConsistency(
            activeHabits,
            datesByHabit,
            thirtyDaysStartStr,
            todayStr,
            todayStr,
            tzOffset
        );

        const recentActivity = Array.from(activityMap.entries()).map(([date, count]) => ({
            date,
            count,
        }));

        res.json({
            today: todayStr,
            activeHabits: activeHabits.length,
            totalCompletions: monthMetrics.completions,
            allTimeCompletions,
            focusScore: monthMetrics.consistency,
            rangeMetrics: {
                7: sevenDayMetrics,
                14: fourteenDayMetrics,
                30: thirtyDayMetrics,
            },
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
        const resolved = resolveTodayAndTz(req, res);
        if (!resolved) return;
        const { todayStr, tzOffset } = resolved;

        const [habits, completions] = await Promise.all([
            prisma.habit.findMany({
                where: { userId },
                select: { id: true, createdAt: true },
            }),
            prisma.completion.findMany({
                where: {
                    userId,
                    date: { lte: parseDateOnlyUTC(todayStr) },
                },
                select: { habitId: true, date: true },
            }),
        ]);

        const completionsByHabit = new Map<string, string[]>();
        for (const c of completions) {
            const d = toDateOnlyString(c.date);
            const list = completionsByHabit.get(c.habitId);
            if (list) {
                list.push(d);
            } else {
                completionsByHabit.set(c.habitId, [d]);
            }
        }

        const currentMonthStart = getStartOfMonthDateOnly(todayStr);
        const currentMonthIdx = getMonthIndex(currentMonthStart);

        const monthlyCohortsMap = new Map<
            string,
            { label: string; size: number; activeByPeriod: number[]; monthIdx: number }
        >();

        for (const habit of habits) {
            const createdStr = getEffectiveCreatedDateStr(habit.createdAt, todayStr, tzOffset);
            const startMonthKey = getStartOfMonthDateOnly(createdStr);
            const startMonthIdx = getMonthIndex(startMonthKey);
            const maxElapsed = Math.max(0, currentMonthIdx - startMonthIdx);

            let cohort = monthlyCohortsMap.get(startMonthKey);
            if (!cohort) {
                cohort = {
                    label: `${formatMonthYearUTC(startMonthKey)} Cohort`,
                    size: 0,
                    activeByPeriod: Array.from({ length: 8 }, () => 0),
                    monthIdx: startMonthIdx,
                };
                monthlyCohortsMap.set(startMonthKey, cohort);
            }
            cohort.size += 1;

            const habitDates = completionsByHabit.get(habit.id) ?? [];
            const activePeriods = new Set<number>();
            for (const dateStr of habitDates) {
                const diff = getMonthIndex(dateStr) - startMonthIdx;
                if (diff >= 0 && diff < 8 && diff <= maxElapsed) {
                    activePeriods.add(diff);
                }
            }
            for (const p of activePeriods) {
                cohort.activeByPeriod[p] += 1;
            }
        }

        const monthlyCohorts = Array.from(monthlyCohortsMap.values())
            .sort((a, b) => a.monthIdx - b.monthIdx)
            .map((data) => {
                const elapsed = Math.max(0, currentMonthIdx - data.monthIdx);
                const retention = data.activeByPeriod
                    .map((activeCount, idx) => {
                        if (idx > elapsed) return null;
                        if (data.size === 0) return 0;
                        return Math.round((activeCount / data.size) * 100);
                    })
                    .filter((val): val is number => val !== null);

                return {
                    cohort: data.label,
                    size: data.size,
                    retention,
                };
            });

        const currentWeekMonday = getMondayOfWeekDateOnly(todayStr);
        const currentWeekMs = parseDateOnlyUTC(currentWeekMonday).getTime();
        const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;

        const weeklyCohortsMap = new Map<
            string,
            { label: string; size: number; activeByPeriod: number[]; mondayMs: number }
        >();

        for (const habit of habits) {
            const createdStr = getEffectiveCreatedDateStr(habit.createdAt, todayStr, tzOffset);
            const startMonday = getMondayOfWeekDateOnly(createdStr);
            const startMondayMs = parseDateOnlyUTC(startMonday).getTime();
            const maxElapsed = Math.max(0, Math.floor((currentWeekMs - startMondayMs) / MS_PER_WEEK));

            let cohort = weeklyCohortsMap.get(startMonday);
            if (!cohort) {
                cohort = {
                    label: formatWeekCohortLabelUTC(startMonday),
                    size: 0,
                    activeByPeriod: Array.from({ length: 8 }, () => 0),
                    mondayMs: startMondayMs,
                };
                weeklyCohortsMap.set(startMonday, cohort);
            }
            cohort.size += 1;

            const habitDates = completionsByHabit.get(habit.id) ?? [];
            const activePeriods = new Set<number>();
            for (const dateStr of habitDates) {
                const compMondayMs = parseDateOnlyUTC(getMondayOfWeekDateOnly(dateStr)).getTime();
                const diff = Math.floor((compMondayMs - startMondayMs) / MS_PER_WEEK);
                if (diff >= 0 && diff < 8 && diff <= maxElapsed) {
                    activePeriods.add(diff);
                }
            }
            for (const p of activePeriods) {
                cohort.activeByPeriod[p] += 1;
            }
        }

        const weeklyCohorts = Array.from(weeklyCohortsMap.values())
            .sort((a, b) => a.mondayMs - b.mondayMs)
            .map((data) => {
                const elapsed = Math.max(0, Math.floor((currentWeekMs - data.mondayMs) / MS_PER_WEEK));
                const retention = data.activeByPeriod
                    .map((activeCount, idx) => {
                        if (idx > elapsed) return null;
                        if (data.size === 0) return 0;
                        return Math.round((activeCount / data.size) * 100);
                    })
                    .filter((val): val is number => val !== null);

                return {
                    cohort: data.label,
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
        const resolved = resolveTodayAndTz(req, res);
        if (!resolved) return;
        const { todayStr, tzOffset } = resolved;

        const [habits, completions, recentCompletionRows] = await Promise.all([
            prisma.habit.findMany({
                where: { userId },
                orderBy: { createdAt: 'desc' },
            }),
            prisma.completion.findMany({
                where: {
                    userId,
                    date: { lte: parseDateOnlyUTC(todayStr) },
                },
                select: { habitId: true, date: true },
            }),
            prisma.completion.findMany({
                where: {
                    userId,
                    date: { lte: parseDateOnlyUTC(todayStr) },
                },
                include: { habit: { select: { name: true, isActive: true } } },
                orderBy: { completedAt: 'desc' },
                take: 15,
            }),
        ]);

        const totalHabitsCreated = habits.length;
        const activeHabitsList = habits.filter((h) => h.isActive);
        const activeHabitsCount = activeHabitsList.length;
        const totalCompletions = completions.length;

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

        let bestRecordedStreak = 0;
        for (const habit of habits) {
            const habitDates = Array.from(datesByHabit.get(habit.id) ?? []);
            const { longestStreak } = computeStreaksFromDateStrings(habitDates, todayStr);
            if (longestStreak > bestRecordedStreak) {
                bestRecordedStreak = longestStreak;
            }
        }

        // Overall consistency across active habits since each habit's creation date
        let activeCompletionsSum = 0;
        let activePossibleDaysSum = 0;
        for (const habit of activeHabitsList) {
            const createdDateStr = getEffectiveCreatedDateStr(habit.createdAt, todayStr, tzOffset);
            const effectiveDays = Math.max(1, diffCalendarDaysInclusive(createdDateStr, todayStr));
            const uniqueDates = datesByHabit.get(habit.id);
            let boundedHabitCount = 0;
            if (uniqueDates) {
                for (const d of uniqueDates) {
                    if (d >= createdDateStr && d <= todayStr) {
                        boundedHabitCount += 1;
                    }
                }
            }
            activeCompletionsSum += boundedHabitCount;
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
            ...recentCompletionRows.map((c) => ({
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
                date: toClientDateOnlyString(h.createdAt, tzOffset),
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
