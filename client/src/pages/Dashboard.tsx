import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Flame, Activity, Plus, ShieldCheck, ArrowUpRight, Check } from 'lucide-react';
import { format } from 'date-fns';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';
import api, { extractApiError } from '../lib/api';
import { formatHeaderDateLabel, parseDateOnlyLocal, toLocalDateString } from '../lib/dates';
import { alertVariants, collapseVariants, listRowVariants } from '../lib/motion';
import type { Habit, LedgerSummary } from '../types';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { Button } from '../components/ui/Button';
import { CheckmarkDraw } from '../components/ui/CheckmarkDraw';
import { MetricCard } from '../components/ui/MetricCard';
import { PageHeader } from '../components/ui/PageHeader';
import { Panel } from '../components/ui/Panel';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/StateViews';

const ACCENT_COLORS = [
    { name: 'Muted Teal', value: '#388186' },
    { name: 'Charcoal', value: '#2E2B2B' },
    { name: 'Soft Mint', value: '#A5E9E1' },
    { name: 'Deep Teal', value: '#2E6D72' },
    { name: 'Slate', value: '#5E5858' },
];

const Dashboard = () => {
    const { user } = useAuth();
    const [habits, setHabits] = useState<Habit[]>([]);
    const [ledger, setLedger] = useState<LedgerSummary | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [actionError, setActionError] = useState('');
    const [savedIndicator, setSavedIndicator] = useState(false);
    const savedTimerRef = useRef<number | null>(null);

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
    const firstName = user?.fullName?.trim().split(/\s+/)[0] || user?.email || 'there';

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
        return () => {
            if (savedTimerRef.current !== null) {
                window.clearTimeout(savedTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (showQuickAdd) {
            quickAddInputRef.current?.focus();
        }
    }, [showQuickAdd]);

    const pulseSavedIndicator = () => {
        if (savedTimerRef.current !== null) {
            window.clearTimeout(savedTimerRef.current);
        }
        setSavedIndicator(true);
        savedTimerRef.current = window.setTimeout(() => {
            setSavedIndicator(false);
        }, 1200);
    };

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
            pulseSavedIndicator();
        } catch (err) {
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
                subtitle={`Welcome back, ${firstName}.`}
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
            <AnimatePresence initial={false}>
                {showQuickAdd && (
                    <motion.div
                        key="quick-add-form"
                        variants={collapseVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        className="overflow-hidden"
                    >
                        <Panel surface="card" padding="sm" className="border-accent">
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
                                        className="flex-1 rounded border-[1.5px] border-border-token bg-page px-3.5 py-2 text-sm text-main placeholder:text-muted/70 transition-[border-color,box-shadow,background-color] duration-150 focus:border-accent focus:bg-card focus:outline-none focus:ring-2 focus:ring-mint-surface/60"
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
                                                        'h-5 w-5 rounded-full border-2 transition-transform duration-150 cursor-pointer',
                                                        newHabitColor === swatch.value
                                                            ? 'border-main scale-110'
                                                            : 'border-border-token opacity-85 hover:opacity-100'
                                                    )}
                                                    style={{ backgroundColor: swatch.value }}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                    <AnimatePresence initial={false}>
                                        {createError && (
                                            <motion.p
                                                key="create-error"
                                                variants={alertVariants}
                                                initial="initial"
                                                animate="animate"
                                                exit="exit"
                                                className="text-xs font-medium text-danger"
                                                role="alert"
                                            >
                                                {createError}
                                            </motion.p>
                                        )}
                                    </AnimatePresence>
                                </div>
                            </form>
                        </Panel>
                    </motion.div>
                )}
            </AnimatePresence>

            <AnimatePresence initial={false}>
                {error && <ErrorBanner key="dash-err" message={error} onRetry={fetchDashboard} />}
                {actionError && <ErrorBanner key="dash-action-err" message={actionError} />}
            </AnimatePresence>

            {loading ? (
                <LoadingState label="Loading today's ledger" />
            ) : (
                <>
                    {/* 3-Metric Summary Strip */}
                    <section className="grid grid-cols-1 sm:grid-cols-3 gap-4" aria-label="Daily metrics">
                        <MetricCard
                            label="Completed today"
                            value={
                                <>
                                    <AnimatedNumber value={completedTodayCount} /> /{' '}
                                    <AnimatedNumber value={activeHabitsCount} />
                                </>
                            }
                            icon={CheckCircle2}
                            accent="teal"
                            progressRatio={activeHabitsCount > 0 ? completedTodayCount / activeHabitsCount : 0}
                        />
                        <MetricCard
                            label="Best active streak"
                            value={
                                <>
                                    <AnimatedNumber value={bestStreak} /> {bestStreak === 1 ? 'day' : 'days'}
                                </>
                            }
                            icon={Flame}
                            accent="teal"
                        />
                        <MetricCard
                            label="7-day consistency"
                            value={<AnimatedNumber value={sevenDayRate} suffix="%" />}
                            icon={Activity}
                            accent="mint"
                            progressRatio={sevenDayRate / 100}
                        />
                    </section>

                    <AnimatePresence initial={false}>
                        {allDone && (
                            <motion.div
                                key="all-done-banner"
                                variants={collapseVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                className="overflow-hidden"
                            >
                                <Panel
                                    surface="mint"
                                    padding="sm"
                                    className="border-accent flex items-center justify-between gap-3"
                                >
                                    <div className="flex items-center gap-2.5">
                                        <ShieldCheck className="h-[18px] w-[18px] text-accent-text shrink-0" aria-hidden="true" />
                                        <span className="text-sm font-semibold text-main">All habits logged for today.</span>
                                    </div>
                                    <span className="font-mono text-xs font-bold text-accent-text tabular-nums">100%</span>
                                </Panel>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Daily Habits Checklist */}
                    <section className="flex flex-col gap-3" aria-label="Habit checklist">
                        <div className="flex items-center justify-between gap-3">
                            <h2 className="font-display text-xl font-semibold text-main">Daily habits</h2>
                            <div className="flex items-center gap-3">
                                <AnimatePresence>
                                    {savedIndicator && (
                                        <motion.span
                                            key="saved-pill"
                                            initial={{ opacity: 0, y: 2 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -2 }}
                                            transition={{ duration: 0.16, ease: 'easeOut' }}
                                            className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-accent-text uppercase"
                                            aria-live="polite"
                                        >
                                            <Check className="h-3 w-3" aria-hidden="true" />
                                            <span>Saved</span>
                                        </motion.span>
                                    )}
                                </AnimatePresence>
                                <span className="font-mono text-xs text-muted uppercase">Last 7 days</span>
                            </div>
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
                                <AnimatePresence initial={false}>
                                    {habits.map((habit) => {
                                        const summary = ledgerMap.get(habit.id);
                                        const done = summary?.completedToday ?? false;
                                        const streak = summary?.currentStreak ?? 0;
                                        const last7 = summary?.last7Days ?? [];
                                        const isToggling = Boolean(togglingIds[habit.id]);

                                        return (
                                            <motion.div
                                                key={habit.id}
                                                variants={listRowVariants}
                                                initial="initial"
                                                animate="animate"
                                                exit="exit"
                                                className={clsx(
                                                    'group w-full rounded border-[1.5px] border-b-[3px] px-4 py-3.5 flex items-center justify-between gap-4 transition-[background-color,border-color] duration-150 ease-out',
                                                    done
                                                        ? 'border-accent/55 bg-mint-soft hover:border-accent'
                                                        : 'border-border-token bg-card hover:border-accent hover:bg-mint-soft/25'
                                                )}
                                            >
                                                <button
                                                    type="button"
                                                    role="checkbox"
                                                    aria-checked={done}
                                                    disabled={isToggling}
                                                    onClick={() => void handleToggleHabit(habit.id)}
                                                    className="flex-1 min-w-0 flex items-center gap-3.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm active:translate-y-[1px] transition-transform duration-100"
                                                >
                                                    <span
                                                        className={clsx(
                                                            'flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border-[1.5px] transition-colors duration-180 ease-out',
                                                            done
                                                                ? 'border-accent bg-mint-surface text-on-mint'
                                                                : 'border-border-token bg-page text-transparent group-hover:border-accent group-hover:bg-mint-soft/60'
                                                        )}
                                                        aria-hidden="true"
                                                    >
                                                        <CheckmarkDraw checked={done} className="h-4 w-4" />
                                                    </span>

                                                    <div className="flex flex-col min-w-0">
                                                        <span className="truncate max-w-full">
                                                            <span
                                                                data-completed={done ? 'true' : 'false'}
                                                                className={clsx(
                                                                    'habit-title-strike text-base font-semibold',
                                                                    done ? 'text-muted' : 'text-main'
                                                                )}
                                                            >
                                                                {habit.name}
                                                            </span>
                                                        </span>
                                                        <span className="font-mono text-xs text-muted tabular-nums">
                                                            <AnimatedNumber value={streak} />d streak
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
                                                                        'h-2.5 w-2.5 rounded-full transition-[background-color,transform] duration-180 ease-out',
                                                                        day.completed
                                                                            ? 'bg-accent scale-100'
                                                                            : 'bg-border-token scale-90'
                                                                    )}
                                                                />
                                                            );
                                                        })}
                                                    </div>

                                                    <Link
                                                        to={`/habits/${habit.id}`}
                                                        aria-label={`View analytics for ${habit.name}`}
                                                        title="View analytics"
                                                        className="flex h-7 w-7 items-center justify-center rounded border border-transparent text-muted opacity-75 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 hover:border-accent/50 hover:bg-card hover:text-accent-text transition-[opacity,background-color,border-color,color] duration-150"
                                                    >
                                                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                                                    </Link>
                                                </div>
                                            </motion.div>
                                        );
                                    })}
                                </AnimatePresence>
                            </div>
                        )}
                    </section>
                </>
            )}
        </div>
    );
};

export default Dashboard;
