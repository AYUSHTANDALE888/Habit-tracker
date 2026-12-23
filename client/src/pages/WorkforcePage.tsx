import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock } from 'lucide-react';
import clsx from 'clsx';
import api, { extractApiError } from '../lib/api';
import {
    formatWeekRangeLabel,
    getWeekDaysMondayToSunday,
    normalizeDateOnly,
    toLocalDateString,
} from '../lib/dates';
import type { Habit, WeeklyCompletion } from '../types';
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

    const handleToggleCell = async (habitId: string, dateStr: string) => {
        const key = `${habitId}::${dateStr}`;
        if (togglingKey === key) return;

        setActionError('');
        const previousCompletions = completions;
        const exists = completionSet.has(key);

        if (exists) {
            setCompletions((prev) => prev.filter((c) => !(c.habitId === habitId && c.date === dateStr)));
        } else {
            setCompletions((prev) => [...prev, { habitId, date: dateStr }]);
        }

        setTogglingKey(key);
        try {
            await api.post('/completions/toggle', { habitId, date: dateStr });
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
            />

            {error && <ErrorBanner message={error} onRetry={fetchBoard} />}
            {actionError && <ErrorBanner message={actionError} />}

            {loading ? (
                <LoadingState label="Loading habit board" />
            ) : habits.length === 0 ? (
                <EmptyState
                    title="No active habits on your board"
                    description="Create a habit first, then use this Monday–Sunday board to check off any day of the current week."
                    action={
                        <Link
                            to="/habits"
                            className="inline-flex items-center rounded border-[1.5px] border-b-[3px] border-ink bg-ink px-4 py-2 text-xs font-semibold text-on-ink"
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
                                <tr className="border-b-[1.5px] border-warm-border bg-sidebar">
                                    <th className="sticky left-0 z-10 bg-sidebar px-5 py-3.5 text-xs font-semibold text-muted border-r border-warm-border min-w-[180px]">
                                        Habit
                                    </th>
                                    {weekDays.map((day) => (
                                        <th
                                            key={day.dateStr}
                                            className={clsx(
                                                'px-2 py-3 text-center font-mono text-xs min-w-[54px]',
                                                day.isToday ? 'text-ochre font-bold' : 'text-muted'
                                            )}
                                        >
                                            <div>{day.shortDay}</div>
                                            <div className="text-[11px] opacity-80">{day.dayNum}</div>
                                        </th>
                                    ))}
                                    <th className="px-5 py-3.5 text-right font-mono text-xs text-muted whitespace-nowrap">
                                        WEEK
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-warm-border">
                                {habits.map((habit) => {
                                    const doneThisWeek = weekDays.filter((d) =>
                                        completionSet.has(`${habit.id}::${d.dateStr}`)
                                    ).length;

                                    return (
                                        <tr key={habit.id}>
                                            <td className="sticky left-0 z-10 bg-card px-5 py-4 text-sm sm:text-base font-semibold text-main border-r border-warm-border whitespace-nowrap">
                                                <Link
                                                    to={`/habits/${habit.id}`}
                                                    className="hover:text-ochre transition-colors"
                                                >
                                                    {habit.name}
                                                </Link>
                                            </td>

                                            {weekDays.map((day) => {
                                                const key = `${habit.id}::${day.dateStr}`;
                                                const isDone = completionSet.has(key);
                                                const isBusy = togglingKey === key;

                                                return (
                                                    <td key={day.dateStr} className="px-2 py-3.5 text-center">
                                                        <button
                                                            type="button"
                                                            aria-pressed={isDone}
                                                            disabled={isBusy}
                                                            onClick={() => void handleToggleCell(habit.id, day.dateStr)}
                                                            aria-label={`${isDone ? 'Unmark' : 'Mark'} ${habit.name} for ${day.shortDay} ${day.dayNum}`}
                                                            className={clsx(
                                                                'inline-flex h-8 w-8 items-center justify-center rounded border-[1.5px] border-b-[3px] transition-all duration-100 active:translate-y-[1px] active:border-b-[1.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ochre cursor-pointer disabled:opacity-60',
                                                                isDone
                                                                    ? 'border-ink bg-ink text-on-ink'
                                                                    : 'border-warm-border bg-page text-muted hover:border-ink'
                                                            )}
                                                        >
                                                            {isDone && <Check className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />}
                                                        </button>
                                                    </td>
                                                );
                                            })}

                                            <td className="px-5 py-4 text-right font-mono text-xs text-main tabular-nums whitespace-nowrap">
                                                {doneThisWeek} / 7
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
                            <Clock className="h-5 w-5 text-ochre shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                            <div className="flex flex-col">
                                <span className="text-base font-semibold text-main">Weekly pace</span>
                                <span className="text-sm text-muted">{paceSummary}</span>
                            </div>
                        </div>
                        <span className="font-mono text-2xl font-bold text-main tabular-nums shrink-0">
                            {totalDone} / {totalPossible}
                        </span>
                    </Panel>
                </>
            )}
        </div>
    );
};

export default WorkforcePage;
