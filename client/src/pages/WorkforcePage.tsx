import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock } from 'lucide-react';
import { format } from 'date-fns';
import clsx from 'clsx';
import api, { extractApiError } from '../lib/api';
import {
    formatWeekRangeLabel,
    getWeekDaysMondayToSunday,
    normalizeDateOnly,
    toLocalDateString,
} from '../lib/dates';
import type { Habit, WeeklyCompletion } from '../types';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { CheckmarkDraw } from '../components/ui/CheckmarkDraw';
import { PageHeader } from '../components/ui/PageHeader';
import { Panel } from '../components/ui/Panel';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/StateViews';

const WorkforcePage = () => {
    const [habits, setHabits] = useState<Habit[]>([]);
    const [completions, setCompletions] = useState<WeeklyCompletion[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [actionError, setActionError] = useState('');
    const [togglingKey, setTogglingKey] = useState<string | null>(null);
    const [inspectedCell, setInspectedCell] = useState<{
        habitName: string;
        dateLabel: string;
        done: boolean;
    } | null>(null);

    const today = new Date();
    const todayStr = toLocalDateString(today);
    const weekDays = getWeekDaysMondayToSunday(today);
    const weekRangeLabel = formatWeekRangeLabel(weekDays);

    const fetchBoard = useCallback(async () => {
        try {
            setError('');
            const [habitsRes, weeklyRes] = await Promise.all([
                api.get<Habit[]>('/habits'),
                api.get<WeeklyCompletion[]>(`/completions/weekly?date=${todayStr}`),
            ]);
            setHabits(habitsRes.data);
            setCompletions(
                weeklyRes.data.map((c) => ({
                    habitId: c.habitId,
                    date: normalizeDateOnly(c.date),
                }))
            );
        } catch (err) {
            setError(extractApiError(err, 'Unable to load the weekly habit board.'));
        } finally {
            setLoading(false);
        }
    }, [todayStr]);

    useEffect(() => {
        void fetchBoard();
    }, [fetchBoard]);

    const completionSet = new Set(completions.map((c) => `${c.habitId}::${c.date}`));

    const handleToggleCell = async (habit: Habit, dateStr: string, dateLabel: string) => {
        const key = `${habit.id}::${dateStr}`;
        if (togglingKey === key) return;

        setActionError('');
        const previousCompletions = completions;
        const exists = completionSet.has(key);
        const nextDone = !exists;

        if (exists) {
            setCompletions((prev) => prev.filter((c) => !(c.habitId === habit.id && c.date === dateStr)));
        } else {
            setCompletions((prev) => [...prev, { habitId: habit.id, date: dateStr }]);
        }
        setInspectedCell({ habitName: habit.name, dateLabel, done: nextDone });

        setTogglingKey(key);
        try {
            await api.post('/completions/toggle', { habitId: habit.id, date: dateStr });
            const weeklyRes = await api.get<WeeklyCompletion[]>(`/completions/weekly?date=${todayStr}`);
            setCompletions(
                weeklyRes.data.map((c) => ({
                    habitId: c.habitId,
                    date: normalizeDateOnly(c.date),
                }))
            );
        } catch (err) {
            setCompletions(previousCompletions);
            setActionError(extractApiError(err, 'Failed to update day completion. Changes were reverted.'));
        } finally {
            setTogglingKey(null);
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
            : `${todayDoneCount} of ${habits.length} active ${habits.length === 1 ? 'habit' : 'habits'} logged today · ${totalDone} of ${totalPossible} weekly days completed.`;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                eyebrow={weekRangeLabel}
                title="Habit board"
                subtitle="Click any day cell to toggle completion."
                actions={
                    <div className="min-h-[28px] flex items-center">
                        <AnimatePresence mode="wait">
                            {inspectedCell && (
                                <motion.span
                                    key={`${inspectedCell.habitName}-${inspectedCell.dateLabel}-${inspectedCell.done}`}
                                    initial={{ opacity: 0, y: 2 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -2 }}
                                    transition={{ duration: 0.14, ease: 'easeOut' }}
                                    className="inline-flex items-center gap-2 rounded border border-border-token bg-card px-2.5 py-1 font-mono text-xs text-muted"
                                >
                                    <span
                                        className={clsx(
                                            'h-2.5 w-2.5 rounded-full border',
                                            inspectedCell.done
                                                ? 'bg-mint-surface border-accent'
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
                                    <span className={inspectedCell.done ? 'text-accent-text font-semibold' : 'text-muted'}>
                                        {inspectedCell.done ? 'Done' : 'Open'}
                                    </span>
                                </motion.span>
                            )}
                        </AnimatePresence>
                    </div>
                }
            />

            <AnimatePresence initial={false}>
                {error && <ErrorBanner key="board-err" message={error} onRetry={fetchBoard} />}
                {actionError && <ErrorBanner key="board-action-err" message={actionError} />}
            </AnimatePresence>

            {loading ? (
                <LoadingState label="Loading habit board" />
            ) : habits.length === 0 ? (
                <EmptyState
                    title="No active habits on your board"
                    description="Create a habit first, then use this Monday–Sunday board to check off any day of the current week."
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
                                <tr className="border-b-[1.5px] border-border-token bg-sidebar">
                                    <th className="sticky left-0 z-10 bg-sidebar px-5 py-3.5 text-xs font-semibold text-main border-r border-border-token min-w-[180px]">
                                        Habit
                                    </th>
                                    {weekDays.map((day) => (
                                        <th
                                            key={day.dateStr}
                                            className={clsx(
                                                'px-2 py-3 text-center font-mono text-xs min-w-[56px]',
                                                day.isToday
                                                    ? 'text-accent-text font-bold bg-mint-soft/70'
                                                    : 'text-muted'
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
                                            className="hover:bg-mint-soft/20 transition-colors duration-150"
                                        >
                                            <td className="sticky left-0 z-10 bg-card px-5 py-4 text-sm sm:text-base font-semibold text-main border-r border-border-token whitespace-nowrap">
                                                <Link
                                                    to={`/habits/${habit.id}`}
                                                    className="hover:text-accent-text transition-colors duration-150"
                                                >
                                                    {habit.name}
                                                </Link>
                                            </td>

                                            {weekDays.map((day) => {
                                                const key = `${habit.id}::${day.dateStr}`;
                                                const isDone = completionSet.has(key);
                                                const isBusy = togglingKey === key;
                                                const dateLabel = format(day.date, 'EEE, MMM d');

                                                return (
                                                    <td
                                                        key={day.dateStr}
                                                        className={clsx(
                                                            'px-2 py-3.5 text-center',
                                                            day.isToday && 'bg-mint-soft/25'
                                                        )}
                                                    >
                                                        <button
                                                            type="button"
                                                            aria-pressed={isDone}
                                                            disabled={isBusy}
                                                            onMouseEnter={() =>
                                                                setInspectedCell({
                                                                    habitName: habit.name,
                                                                    dateLabel,
                                                                    done: isDone,
                                                                })
                                                            }
                                                            onFocus={() =>
                                                                setInspectedCell({
                                                                    habitName: habit.name,
                                                                    dateLabel,
                                                                    done: isDone,
                                                                })
                                                            }
                                                            onMouseLeave={() => setInspectedCell(null)}
                                                            onClick={() =>
                                                                void handleToggleCell(habit, day.dateStr, dateLabel)
                                                            }
                                                            title={`${habit.name} · ${dateLabel}: ${isDone ? 'Completed' : 'Not logged'}`}
                                                            aria-label={`${isDone ? 'Unmark' : 'Mark'} ${habit.name} for ${dateLabel}`}
                                                            className={clsx(
                                                                'inline-flex h-8 w-8 items-center justify-center rounded border-[1.5px] border-b-[3px] transition-[background-color,border-color,color,transform] duration-180 ease-out active:duration-100 active:translate-y-[1px] active:border-b-[1.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer disabled:opacity-60',
                                                                isDone
                                                                    ? 'border-accent bg-mint-surface text-on-mint hover:brightness-95'
                                                                    : 'border-border-token bg-page text-muted hover:border-accent hover:bg-mint-soft/60'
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
                        surface="sidebar"
                        padding="md"
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                        <div className="flex items-start sm:items-center gap-3">
                            <span className="flex h-8 w-8 items-center justify-center rounded border border-accent/30 bg-mint-soft shrink-0">
                                <Clock className="h-4 w-4 text-accent-text" aria-hidden="true" />
                            </span>
                            <div className="flex flex-col">
                                <span className="text-base font-semibold text-main">Weekly pace</span>
                                <span className="text-sm text-muted">{paceSummary}</span>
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
