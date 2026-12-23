import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Check, CheckCircle2, Flame, Activity, Plus, ShieldCheck, ArrowUpRight } from 'lucide-react';
import clsx from 'clsx';
import api, { extractApiError } from '../lib/api';
import { formatHeaderDateLabel, parseDateOnlyLocal, toLocalDateString } from '../lib/dates';
import type { Habit, LedgerSummary } from '../types';
import { Button } from '../components/ui/Button';
import { MetricCard } from '../components/ui/MetricCard';
import { PageHeader } from '../components/ui/PageHeader';
import { Panel } from '../components/ui/Panel';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/StateViews';
import { format } from 'date-fns';

const ACCENT_COLORS = [
    { name: 'Ochre', value: '#9B4500' },
    { name: 'Ink', value: '#181612' },
    { name: 'Moss', value: '#166534' },
    { name: 'Stone', value: '#7C766E' },
    { name: 'Umber', value: '#682C00' },
];

const Dashboard = () => {
    const [habits, setHabits] = useState<Habit[]>([]);
    const [ledger, setLedger] = useState<LedgerSummary | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [actionError, setActionError] = useState('');

    // Quick-add form state
    const [showQuickAdd, setShowQuickAdd] = useState(false);
    const [newHabitName, setNewHabitName] = useState('');
    const [newHabitColor, setNewHabitColor] = useState(ACCENT_COLORS[0].value);
    const [creating, setCreating] = useState(false);
    const [createError, setCreateError] = useState('');
    const [togglingIds, setTogglingIds] = useState<Record<string, boolean>>({});
    const quickAddInputRef = useRef<HTMLInputElement>(null);

    const today = new Date();
    const todayStr = toLocalDateString(today);

    const fetchDashboard = useCallback(async () => {
        try {
            setError('');
            const [habitsRes, ledgerRes] = await Promise.all([
                api.get<Habit[]>('/habits'),
                api.get<LedgerSummary>(`/analytics/ledger?today=${todayStr}`),
            ]);
            setHabits(habitsRes.data);
            setLedger(ledgerRes.data);
        } catch (err) {
            setError(extractApiError(err, 'Unable to load today’s ledger.'));
        } finally {
            setLoading(false);
        }
    }, [todayStr]);

    useEffect(() => {
        void fetchDashboard();
    }, [fetchDashboard]);

    useEffect(() => {
        if (showQuickAdd) {
            quickAddInputRef.current?.focus();
        }
    }, [showQuickAdd]);

    const handleQuickAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = newHabitName.trim();
        if (!trimmed) {
            setCreateError('Enter a habit name.');
            return;
        }

        try {
            setCreating(true);
            setCreateError('');
            await api.post('/habits', {
                name: trimmed,
                color: newHabitColor,
            });
            setNewHabitName('');
            setShowQuickAdd(false);
            await fetchDashboard();
        } catch (err) {
            setCreateError(extractApiError(err, 'Failed to create habit.'));
        } finally {
            setCreating(false);
        }
    };

    const handleToggleHabit = async (habitId: string) => {
        if (!ledger || togglingIds[habitId]) return;

        setActionError('');
        const previousLedger = ledger;

        // Optimistic update for responsive tactile feedback
        const nextHabits = ledger.habits.map((item) => {
            if (item.habitId !== habitId) return item;
            const nextDone = !item.completedToday;
            const nextStreak = nextDone
                ? item.currentStreak + 1
                : Math.max(0, item.currentStreak - 1);
            const nextLast7 = item.last7Days.map((d, idx) =>
                idx === item.last7Days.length - 1 ? { ...d, completed: nextDone } : d
            );
            return {
                ...item,
                completedToday: nextDone,
                currentStreak: nextStreak,
                last7Days: nextLast7,
            };
        });

        const nextCompletedToday = nextHabits.filter((h) => h.completedToday).length;
        const nextBestStreak = nextHabits.reduce((max, h) => Math.max(max, h.currentStreak), 0);
        const totalLast7 = nextHabits.reduce(
            (sum, h) => sum + h.last7Days.filter((d) => d.completed).length,
            0
        );
        const totalPossible = nextHabits.length * 7;

        setLedger({
            ...ledger,
            completedToday: nextCompletedToday,
            bestActiveStreak: nextBestStreak,
            sevenDayConsistency: totalPossible > 0 ? Math.round((totalLast7 / totalPossible) * 100) : 0,
            habits: nextHabits,
        });

        setTogglingIds((prev) => ({ ...prev, [habitId]: true }));

        try {
            await api.post('/completions/toggle', { habitId, date: todayStr });
            const ledgerRes = await api.get<LedgerSummary>(`/analytics/ledger?today=${todayStr}`);
            setLedger(ledgerRes.data);
        } catch (err) {
            // Roll back on failure
            setLedger(previousLedger);
            setActionError(extractApiError(err, 'Could not update completion. Changes were reverted.'));
        } finally {
            setTogglingIds((prev) => ({ ...prev, [habitId]: false }));
        }
    };

    const ledgerMap = new Map(ledger?.habits.map((h) => [h.habitId, h]) ?? []);
    const activeHabitsCount = ledger?.activeHabits ?? habits.length;
    const completedTodayCount = ledger?.completedToday ?? 0;
    const bestStreak = ledger?.bestActiveStreak ?? 0;
    const sevenDayRate = ledger?.sevenDayConsistency ?? 0;
    const allDone = activeHabitsCount > 0 && completedTodayCount === activeHabitsCount;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                eyebrow={formatHeaderDateLabel(today)}
                title="Today’s ledger"
                actions={
                    <Button
                        onClick={() => {
                            setCreateError('');
                            setShowQuickAdd((prev) => !prev);
                        }}
                        aria-expanded={showQuickAdd}
                    >
                        <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
                        <span>New habit</span>
                    </Button>
                }
            />

            {/* Inline Quick-Add Form */}
            {showQuickAdd && (
                <Panel surface="card" padding="sm" className="border-ink">
                    <form onSubmit={handleQuickAdd} className="flex flex-col gap-3">
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                            <label htmlFor="quick-add-habit-name" className="sr-only">
                                Habit name
                            </label>
                            <input
                                ref={quickAddInputRef}
                                id="quick-add-habit-name"
                                type="text"
                                maxLength={80}
                                value={newHabitName}
                                onChange={(e) => {
                                    setNewHabitName(e.target.value);
                                    if (createError) setCreateError('');
                                }}
                                placeholder="e.g., Read 20 pages before bed"
                                className="flex-1 rounded border-[1.5px] border-warm-border bg-page px-3.5 py-2 text-sm text-main placeholder:text-muted/70 focus:border-ink focus:outline-none focus:ring-2 focus:ring-ochre/25"
                            />
                            <div className="flex items-center gap-2 shrink-0">
                                <Button type="submit" size="sm" loading={creating}>
                                    {creating ? 'Adding…' : 'Add to ledger'}
                                </Button>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    disabled={creating}
                                    onClick={() => {
                                        setShowQuickAdd(false);
                                        setCreateError('');
                                    }}
                                >
                                    Cancel
                                </Button>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="flex items-center gap-2">
                                <span className="text-xs text-muted">Marker color:</span>
                                <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Habit marker color">
                                    {ACCENT_COLORS.map((swatch) => (
                                        <button
                                            key={swatch.value}
                                            type="button"
                                            role="radio"
                                            aria-checked={newHabitColor === swatch.value}
                                            aria-label={swatch.name}
                                            onClick={() => setNewHabitColor(swatch.value)}
                                            className={clsx(
                                                'h-5 w-5 rounded-full border-2 transition-transform cursor-pointer',
                                                newHabitColor === swatch.value
                                                    ? 'border-main scale-110'
                                                    : 'border-transparent opacity-80 hover:opacity-100'
                                            )}
                                            style={{ backgroundColor: swatch.value }}
                                        />
                                    ))}
                                </div>
                            </div>
                            {createError && (
                                <p className="text-xs font-medium text-danger" role="alert">
                                    {createError}
                                </p>
                            )}
                        </div>
                    </form>
                </Panel>
            )}

            {error && <ErrorBanner message={error} onRetry={fetchDashboard} />}
            {actionError && <ErrorBanner message={actionError} />}

            {loading ? (
                <LoadingState label="Loading today's ledger" />
            ) : (
                <>
                    {/* 3-Metric Summary Strip */}
                    <section className="grid grid-cols-1 sm:grid-cols-3 gap-4" aria-label="Daily metrics">
                        <MetricCard
                            label="Completed today"
                            value={`${completedTodayCount} / ${activeHabitsCount}`}
                            icon={CheckCircle2}
                        />
                        <MetricCard
                            label="Best active streak"
                            value={`${bestStreak} ${bestStreak === 1 ? 'day' : 'days'}`}
                            icon={Flame}
                            accent="ochre"
                        />
                        <MetricCard
                            label="7-day consistency"
                            value={`${sevenDayRate}%`}
                            icon={Activity}
                        />
                    </section>

                    {allDone && (
                        <Panel
                            surface="sidebar"
                            padding="sm"
                            className="border-ochre flex items-center justify-between gap-3"
                        >
                            <div className="flex items-center gap-2.5">
                                <ShieldCheck className="h-[18px] w-[18px] text-ochre shrink-0" aria-hidden="true" />
                                <span className="text-sm font-semibold text-main">All habits logged for today.</span>
                            </div>
                            <span className="font-mono text-xs text-ochre tabular-nums">100%</span>
                        </Panel>
                    )}

                    {/* Daily Habits Checklist */}
                    <section className="flex flex-col gap-3" aria-label="Habit checklist">
                        <div className="flex items-center justify-between">
                            <h2 className="font-display text-xl font-semibold text-main">Daily habits</h2>
                            <span className="font-mono text-xs text-muted uppercase">Last 7 days</span>
                        </div>

                        {habits.length === 0 ? (
                            <EmptyState
                                title="No active habits yet"
                                description="Add your first daily habit to begin building a reliable completion record."
                                action={
                                    <Button onClick={() => setShowQuickAdd(true)}>
                                        <Plus className="h-4 w-4" aria-hidden="true" />
                                        <span>Create your first habit</span>
                                    </Button>
                                }
                            />
                        ) : (
                            <div className="flex flex-col gap-2.5">
                                {habits.map((habit) => {
                                    const summary = ledgerMap.get(habit.id);
                                    const done = summary?.completedToday ?? false;
                                    const streak = summary?.currentStreak ?? 0;
                                    const last7 = summary?.last7Days ?? [];
                                    const isToggling = Boolean(togglingIds[habit.id]);

                                    return (
                                        <div
                                            key={habit.id}
                                            className={clsx(
                                                'w-full rounded border-[1.5px] border-b-[3px] border-warm-border px-4 py-3.5 flex items-center justify-between gap-4 transition-colors duration-100',
                                                done ? 'bg-sidebar' : 'bg-card hover:border-ink'
                                            )}
                                        >
                                            <button
                                                type="button"
                                                role="checkbox"
                                                aria-checked={done}
                                                disabled={isToggling}
                                                onClick={() => void handleToggleHabit(habit.id)}
                                                className="flex-1 min-w-0 flex items-center gap-3.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ochre rounded-sm"
                                            >
                                                <span
                                                    className={clsx(
                                                        'flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border-[1.5px] border-ink transition-colors duration-100',
                                                        done ? 'bg-ink text-on-ink' : 'bg-card text-transparent'
                                                    )}
                                                    aria-hidden="true"
                                                >
                                                    {done && <Check className="h-4 w-4 stroke-[2.5]" />}
                                                </span>

                                                <div className="flex flex-col min-w-0">
                                                    <span
                                                        className={clsx(
                                                            'text-base font-semibold truncate',
                                                            done ? 'text-muted line-through' : 'text-main'
                                                        )}
                                                    >
                                                        {habit.name}
                                                    </span>
                                                    <span className="font-mono text-xs text-muted tabular-nums">
                                                        {streak}d streak
                                                    </span>
                                                </div>
                                            </button>

                                            <div className="flex items-center gap-3 shrink-0">
                                                {/* 7-day completion dots */}
                                                <div
                                                    className="hidden sm:flex items-center gap-1.5"
                                                    aria-label={`Last 7 days for ${habit.name}`}
                                                >
                                                    {last7.map((day) => {
                                                        const dayLabel = format(parseDateOnlyLocal(day.date), 'EEE, MMM d');
                                                        return (
                                                            <span
                                                                key={day.date}
                                                                title={`${dayLabel}: ${day.completed ? 'Completed' : 'Missed'}`}
                                                                aria-label={`${dayLabel}: ${day.completed ? 'Completed' : 'Missed'}`}
                                                                className={clsx(
                                                                    'h-2.5 w-2.5 rounded-full',
                                                                    day.completed ? 'bg-ochre' : 'bg-warm-border'
                                                                )}
                                                            />
                                                        );
                                                    })}
                                                </div>

                                                <Link
                                                    to={`/habits/${habit.id}`}
                                                    aria-label={`View analytics for ${habit.name}`}
                                                    title="View analytics"
                                                    className="flex h-7 w-7 items-center justify-center rounded border border-transparent text-muted hover:border-warm-border hover:bg-page hover:text-main transition-colors"
                                                >
                                                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                                                </Link>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                </>
            )}
        </div>
    );
};

export default Dashboard;
