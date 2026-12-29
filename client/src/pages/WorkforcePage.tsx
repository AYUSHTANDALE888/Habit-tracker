import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { format } from 'date-fns';
import clsx from 'clsx';
import api, { extractApiError } from '../lib/api';
import {
    formatWeekRangeLabel,
    getShiftedWeekReferenceDate,
    getWeekDaysMondayToSunday,
    normalizeDateOnly,
    parseDateOnlyLocal,
    toLocalDateString,
} from '../lib/dates';
import {
    getCachedValue,
    invalidateHabitAnalyticsCaches,
    setCachedValue,
} from '../lib/queryCache';
import { useTodayString } from '../lib/useToday';
import { usePageMeta } from '../lib/usePageMeta';
import type { Habit, WeeklyCompletion } from '../types';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { Button } from '../components/ui/Button';
import { CheckmarkDraw } from '../components/ui/CheckmarkDraw';
import { HabitIcon } from '../components/ui/HabitIcon';
import { PageHeader } from '../components/ui/PageHeader';
import { Panel } from '../components/ui/Panel';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/StateViews';

const WorkforcePage = () => {
    usePageMeta({
        title: 'HabitFlow | Habit Board',
        description: 'Track Monday-to-Sunday habit completions across weeks.',
        noIndex: true,
    });
    const todayStr = useTodayString();
    const [weekOffset, setWeekOffset] = useState(0);

    const todayDate = parseDateOnlyLocal(todayStr);
    const referenceDate = getShiftedWeekReferenceDate(todayDate, weekOffset);
    const referenceDateStr = toLocalDateString(referenceDate);
    const weekDays = getWeekDaysMondayToSunday(referenceDate, todayStr);
    const weekRangeLabel = formatWeekRangeLabel(weekDays);
    const weekMondayStr = weekDays[0]?.dateStr ?? referenceDateStr;

    const habitsCacheKey = 'habits:active';
    const weeklyCacheKey = `weekly:${weekMondayStr}`;

    const [habits, setHabits] = useState<Habit[]>(
        () => getCachedValue<Habit[]>(habitsCacheKey) ?? []
    );
    const [completions, setCompletions] = useState<WeeklyCompletion[]>(
        () => getCachedValue<WeeklyCompletion[]>(weeklyCacheKey) ?? []
    );
    const [loading, setLoading] = useState(
        () => !getCachedValue(habitsCacheKey) || !getCachedValue(weeklyCacheKey)
    );
    const [error, setError] = useState('');
    const [actionError, setActionError] = useState('');
    const [togglingKeys, setTogglingKeys] = useState<Record<string, boolean>>({});
    const [inspectedCell, setInspectedCell] = useState<{
        habitName: string;
        dateLabel: string;
        done: boolean;
        isFuture?: boolean;
    } | null>(null);

    const fetchBoard = useCallback(async () => {
        const hKey = 'habits:active';
        const wKey = `weekly:${weekMondayStr}`;
        const hasCache = Boolean(getCachedValue(hKey) && getCachedValue(wKey));
        try {
            setError('');
            if (!hasCache) {
                setLoading(true);
            }
            const [habitsRes, weeklyRes] = await Promise.all([
                api.get<Habit[]>('/habits'),
                api.get<WeeklyCompletion[]>(`/completions/weekly?date=${referenceDateStr}`),
            ]);
            const normalized = weeklyRes.data.map((c) => ({
                habitId: c.habitId,
                date: normalizeDateOnly(c.date),
            }));
            setHabits(habitsRes.data);
            setCompletions(normalized);
            setCachedValue(hKey, habitsRes.data);
            setCachedValue(wKey, normalized);
        } catch (err) {
            setError(extractApiError(err, 'Unable to load the weekly habit board.'));
        } finally {
            setLoading(false);
        }
    }, [referenceDateStr, weekMondayStr]);

    useEffect(() => {
        void fetchBoard();
    }, [fetchBoard]);

    const completionSet = new Set(completions.map((c) => `${c.habitId}::${c.date}`));

    const handleToggleCell = async (habit: Habit, dateStr: string, dateLabel: string) => {
        if (dateStr > todayStr) return;
        const key = `${habit.id}::${dateStr}`;
        if (togglingKeys[key]) return;

        setActionError('');
        const wasDone = completionSet.has(key);
        const nextDone = !wasDone;

        setCompletions((prev) => {
            const existsNow = prev.some((c) => c.habitId === habit.id && c.date === dateStr);
            const next = existsNow
                ? prev.filter((c) => !(c.habitId === habit.id && c.date === dateStr))
                : [...prev, { habitId: habit.id, date: dateStr }];
            setCachedValue(`weekly:${weekMondayStr}`, next);
            return next;
        });
        setInspectedCell({ habitName: habit.name, dateLabel, done: nextDone });

        setTogglingKeys((prev) => ({ ...prev, [key]: true }));
        try {
            const res = await api.post<{ completed: boolean; date: string }>('/completions/toggle', {
                habitId: habit.id,
                date: dateStr,
                today: todayStr,
            });
            const serverDone = Boolean(res.data.completed);

            setCompletions((prev) => {
                const existsNow = prev.some((c) => c.habitId === habit.id && c.date === dateStr);
                if (serverDone && !existsNow) {
                    const next = [...prev, { habitId: habit.id, date: dateStr }];
                    setCachedValue(`weekly:${weekMondayStr}`, next);
                    return next;
                }
                if (!serverDone && existsNow) {
                    const next = prev.filter((c) => !(c.habitId === habit.id && c.date === dateStr));
                    setCachedValue(`weekly:${weekMondayStr}`, next);
                    return next;
                }
                return prev;
            });

            invalidateHabitAnalyticsCaches(habit.id);
        } catch (err) {
            // Roll back only this specific (habitId, dateStr) cell
            setCompletions((prev) => {
                const existsNow = prev.some((c) => c.habitId === habit.id && c.date === dateStr);
                let reverted = prev;
                if (wasDone && !existsNow) {
                    reverted = [...prev, { habitId: habit.id, date: dateStr }];
                } else if (!wasDone && existsNow) {
                    reverted = prev.filter((c) => !(c.habitId === habit.id && c.date === dateStr));
                }
                setCachedValue(`weekly:${weekMondayStr}`, reverted);
                return reverted;
            });
            setActionError(extractApiError(err, 'Failed to update day completion. Changes were reverted.'));
        } finally {
            setTogglingKeys((prev) => ({ ...prev, [key]: false }));
        }
    };

    const totalPossible = habits.length * 7;
    const totalDone = habits.reduce((sum, habit) => {
        const habitDone = weekDays.filter((d) => completionSet.has(`${habit.id}::${d.dateStr}`)).length;
        return sum + habitDone;
    }, 0);
    const todayDoneCount = habits.filter((h) => completionSet.has(`${h.id}::${todayStr}`)).length;

    const paceSummary =
        habits.length === 0
            ? 'Add habits to start tracking your Monday–Sunday week.'
            : weekOffset === 0
              ? `${todayDoneCount} of ${habits.length} active ${habits.length === 1 ? 'habit' : 'habits'} logged today · ${totalDone} of ${totalPossible} weekly days completed.`
              : `Reviewing ${weekRangeLabel} · ${totalDone} of ${totalPossible} weekly days completed.`;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                eyebrow={weekOffset === 0 ? `${weekRangeLabel} · CURRENT WEEK` : weekRangeLabel}
                title="Habit board"
                subtitle="Click any day cell up to today to toggle completion."
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex items-center gap-1 rounded border-[1.5px] border-border-token bg-subtle p-1">
                            <Button
                                variant="ghost"
                                size="sm"
                                aria-label="Previous week"
                                onClick={() => setWeekOffset((w) => w - 1)}
                                className="min-h-[30px] px-2"
                            >
                                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                                <span>Prev</span>
                            </Button>
                            {weekOffset !== 0 && (
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => setWeekOffset(0)}
                                    className="min-h-[30px] px-2.5"
                                >
                                    Current week
                                </Button>
                            )}
                            <Button
                                variant="ghost"
                                size="sm"
                                aria-label="Next week"
                                disabled={weekOffset >= 0}
                                onClick={() => setWeekOffset((w) => Math.min(0, w + 1))}
                                className="min-h-[30px] px-2"
                            >
                                <span>Next</span>
                                <ChevronRight className="h-4 w-4" aria-hidden="true" />
                            </Button>
                        </div>
                    </div>
                }
            />

            <div className="min-h-[28px] -mt-4 flex items-center">
                <AnimatePresence mode="wait">
                    {inspectedCell && (
                        <motion.span
                            key={`${inspectedCell.habitName}-${inspectedCell.dateLabel}-${inspectedCell.done}-${inspectedCell.isFuture}`}
                            initial={{ opacity: 0, y: 2 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -2 }}
                            transition={{ duration: 0.14, ease: 'easeOut' }}
                            className="inline-flex items-center gap-2 rounded border border-border-token bg-card px-2.5 py-1 font-mono text-xs text-secondary"
                        >
                            <span
                                className={clsx(
                                    'h-2.5 w-2.5 rounded-full border',
                                    inspectedCell.done
                                        ? 'bg-mint-surface border-mint-surface'
                                        : 'bg-subtle border-border-token'
                                )}
                                aria-hidden="true"
                            />
                            <span className="text-main font-medium truncate max-w-[160px]">
                                {inspectedCell.habitName}
                            </span>
                            <span>·</span>
                            <span>{inspectedCell.dateLabel}</span>
                            <span>·</span>
                            <span className={inspectedCell.done ? 'text-mint-text font-semibold' : 'text-muted'}>
                                {inspectedCell.isFuture ? 'Upcoming' : inspectedCell.done ? 'Done' : 'Open'}
                            </span>
                        </motion.span>
                    )}
                </AnimatePresence>
            </div>

            <AnimatePresence initial={false}>
                {error && <ErrorBanner key="board-err" message={error} onRetry={fetchBoard} />}
                {actionError && <ErrorBanner key="board-action-err" message={actionError} />}
            </AnimatePresence>

            {loading ? (
                <LoadingState label="Loading habit board" />
            ) : habits.length === 0 ? (
                <EmptyState
                    title="No active habits on your board"
                    description="Create a habit first, then use this Monday–Sunday board to check off days across weeks."
                    action={
                        <Link
                            to="/habits"
                            className="inline-flex items-center rounded border-[1.5px] border-b-[3px] border-accent bg-accent px-4 py-2 text-xs font-semibold text-on-accent transition-[background-color,transform] duration-150 active:translate-y-[1px]"
                        >
                            Manage habits
                        </Link>
                    }
                />
            ) : (
                <>
                    {/* Weekly Matrix */}
                    <Panel surface="card" padding="none" className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b-[1.5px] border-border-token bg-subtle">
                                    <th className="sticky left-0 z-10 bg-subtle px-5 py-3.5 text-xs font-semibold text-main border-r border-border-token min-w-[180px]">
                                        Habit
                                    </th>
                                    {weekDays.map((day) => (
                                        <th
                                            key={day.dateStr}
                                            className={clsx(
                                                'px-2 py-3 text-center font-mono text-xs min-w-[56px]',
                                                day.isToday
                                                    ? 'text-accent-text font-bold border-b-2 border-b-accent'
                                                    : 'text-secondary'
                                            )}
                                        >
                                            <div>{day.shortDay}</div>
                                            <div className="text-[11px] opacity-85">{day.dayNum}</div>
                                        </th>
                                    ))}
                                    <th className="px-5 py-3.5 text-right font-mono text-xs text-main whitespace-nowrap">
                                        WEEK
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border-token">
                                {habits.map((habit) => {
                                    const doneThisWeek = weekDays.filter((d) =>
                                        completionSet.has(`${habit.id}::${d.dateStr}`)
                                    ).length;

                                    return (
                                        <tr
                                            key={habit.id}
                                            className="hover:bg-elevated/30 transition-colors duration-150"
                                        >
                                            <td className="sticky left-0 z-10 bg-card px-5 py-4 text-sm sm:text-base font-semibold text-main border-r border-border-token whitespace-nowrap">
                                                <Link
                                                    to={`/habits/${habit.id}`}
                                                    className="inline-flex items-center gap-2.5 hover:text-accent-text transition-colors duration-150"
                                                >
                                                    <span
                                                        className="h-2.5 w-2.5 rounded-full shrink-0 border border-border-token"
                                                        style={{ backgroundColor: habit.color || '#388186' }}
                                                        aria-hidden="true"
                                                    />
                                                    <HabitIcon icon={habit.icon} className="h-3.5 w-3.5 text-secondary shrink-0" />
                                                    <span>{habit.name}</span>
                                                </Link>
                                            </td>

                                            {weekDays.map((day) => {
                                                const key = `${habit.id}::${day.dateStr}`;
                                                const isDone = completionSet.has(key);
                                                const isFuture = day.dateStr > todayStr;
                                                const isBusy = Boolean(togglingKeys[key]);
                                                const dateLabel = format(day.date, 'EEE, MMM d');

                                                return (
                                                    <td key={day.dateStr} className="px-2 py-3.5 text-center">
                                                        <button
                                                            type="button"
                                                            aria-pressed={isDone}
                                                            disabled={isBusy || isFuture}
                                                            onMouseEnter={() =>
                                                                setInspectedCell({
                                                                    habitName: habit.name,
                                                                    dateLabel,
                                                                    done: isDone,
                                                                    isFuture,
                                                                })
                                                            }
                                                            onFocus={() =>
                                                                setInspectedCell({
                                                                    habitName: habit.name,
                                                                    dateLabel,
                                                                    done: isDone,
                                                                    isFuture,
                                                                })
                                                            }
                                                            onMouseLeave={() => setInspectedCell(null)}
                                                            onClick={() =>
                                                                void handleToggleCell(habit, day.dateStr, dateLabel)
                                                            }
                                                            title={
                                                                isFuture
                                                                    ? `${habit.name} · ${dateLabel}: Future dates cannot be logged`
                                                                    : `${habit.name} · ${dateLabel}: ${isDone ? 'Completed' : 'Not logged'}`
                                                            }
                                                            aria-label={
                                                                isFuture
                                                                    ? `${habit.name} on ${dateLabel} (upcoming date, locked)`
                                                                    : `${isDone ? 'Unmark' : 'Mark'} ${habit.name} for ${dateLabel}`
                                                            }
                                                            className={clsx(
                                                                'inline-flex h-8 w-8 items-center justify-center rounded border-[1.5px] transition-[background-color,border-color,color,transform] duration-180 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                                                                isFuture
                                                                    ? 'border-dashed border-border-token/70 bg-subtle/40 text-muted/40 cursor-not-allowed opacity-55'
                                                                    : clsx(
                                                                          'border-b-[3px] active:duration-100 active:translate-y-[1px] active:border-b-[1.5px] cursor-pointer disabled:opacity-60',
                                                                          isDone
                                                                              ? 'border-mint-surface bg-mint-surface text-on-mint hover:brightness-95'
                                                                              : 'border-border-token bg-page text-muted hover:border-accent hover:bg-elevated'
                                                                      )
                                                            )}
                                                        >
                                                            <CheckmarkDraw checked={isDone} className="h-4 w-4" />
                                                        </button>
                                                    </td>
                                                );
                                            })}

                                            <td className="px-5 py-4 text-right font-mono text-xs font-semibold text-main tabular-nums whitespace-nowrap">
                                                <AnimatedNumber value={doneThisWeek} /> / 7
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </Panel>

                    {/* Weekly Pace Summary */}
                    <Panel
                        surface="card"
                        padding="md"
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                        <div className="flex items-start sm:items-center gap-3">
                            <Clock className="h-5 w-5 text-secondary shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                            <div className="flex flex-col">
                                <span className="text-base font-semibold text-main">Weekly pace</span>
                                <span className="text-sm text-secondary">{paceSummary}</span>
                            </div>
                        </div>
                        <span className="font-mono text-2xl font-bold text-main tabular-nums shrink-0">
                            <AnimatedNumber value={totalDone} /> / <AnimatedNumber value={totalPossible} />
                        </span>
                    </Panel>
                </>
            )}
        </div>
    );
};

export default WorkforcePage;
