import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Flame, Activity, Plus, ShieldCheck, ArrowUpRight, Check } from 'lucide-react';
import { format } from 'date-fns';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';
import api, { extractApiError } from '../lib/api';
import { HABIT_COLORS } from '../lib/colors';
import {
    formatHeaderDateLabel,
    getClientTzOffsetParam,
    parseDateOnlyLocal,
} from '../lib/dates';
import { alertVariants, collapseVariants, listRowVariants } from '../lib/motion';
import {
    getCachedValue,
    invalidateAllHabitCaches,
    invalidateHabitAnalyticsCaches,
    setCachedValue,
} from '../lib/queryCache';
import { useTodayString } from '../lib/useToday';
import { usePageMeta } from '../lib/usePageMeta';
import type {
    Habit,
    HabitLedgerItem,
    LedgerSummary,
    ToggleCompletionResponse,
} from '../types';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { Button } from '../components/ui/Button';
import { CheckmarkDraw } from '../components/ui/CheckmarkDraw';
import { ColorSwatchPicker } from '../components/ui/ColorSwatchPicker';
import { HabitIcon } from '../components/ui/HabitIcon';
import { MetricCard } from '../components/ui/MetricCard';
import { PageHeader } from '../components/ui/PageHeader';
import { Panel } from '../components/ui/Panel';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/StateViews';

function buildCreationDateMap(habits: Habit[], todayStr: string): Map<string, string> {
    const map = new Map<string, string>();
    for (const h of habits) {
        const d = format(new Date(h.createdAt), 'yyyy-MM-dd');
        map.set(h.id, d > todayStr ? todayStr : d);
    }
    return map;
}

function recalculateLedgerMetrics(
    prev: LedgerSummary,
    updatedHabit: HabitLedgerItem,
    habits: Habit[]
): LedgerSummary {
    const nextHabits = prev.habits.map((item) =>
        item.habitId === updatedHabit.habitId ? updatedHabit : item
    );
    const completedToday = nextHabits.filter((h) => h.completedToday).length;
    const bestActiveStreak = nextHabits.reduce((max, h) => Math.max(max, h.currentStreak), 0);
    const createdMap = buildCreationDateMap(habits, prev.today);

    let done7 = 0;
    let possible7 = 0;
    for (const item of nextHabits) {
        const createdStr = createdMap.get(item.habitId);
        const rangeStart = item.last7Days[0]?.date;
        if (createdStr && rangeStart && createdStr > prev.today) {
            continue;
        }
        const eligibleDays = createdStr
            ? item.last7Days.filter((d) => d.date >= createdStr).length
            : item.last7Days.length;
        possible7 += eligibleDays;
        done7 += item.last7Days.filter((d) => d.completed).length;
    }

    return {
        ...prev,
        completedToday,
        bestActiveStreak,
        sevenDayConsistency:
            possible7 > 0 ? Math.min(100, Math.round((done7 / possible7) * 100)) : 0,
        habits: nextHabits,
    };
}

const Dashboard = () => {
    usePageMeta({
        title: 'HabitFlow | Dashboard',
        description: 'Your daily HabitFlow habit ledger, streaks, and 7-day consistency.',
        noIndex: true,
    });
    const { user } = useAuth();
    const todayStr = useTodayString();
    const todayDate = parseDateOnlyLocal(todayStr);

    const habitsCacheKey = 'habits:active';
    const ledgerCacheKey = `ledger:${todayStr}`;

    const [habits, setHabits] = useState<Habit[]>(
        () => getCachedValue<Habit[]>(habitsCacheKey) ?? []
    );
    const [ledger, setLedger] = useState<LedgerSummary | null>(
        () => getCachedValue<LedgerSummary>(ledgerCacheKey) ?? null
    );
    const [loading, setLoading] = useState(
        () => !getCachedValue(habitsCacheKey) || !getCachedValue(ledgerCacheKey)
    );
    const [error, setError] = useState('');
    const [actionError, setActionError] = useState('');
    const [savedIndicator, setSavedIndicator] = useState(false);
    const savedTimerRef = useRef<number | null>(null);

    // Quick-add form state
    const [showQuickAdd, setShowQuickAdd] = useState(false);
    const [newHabitName, setNewHabitName] = useState('');
    const [newHabitColor, setNewHabitColor] = useState<string>(HABIT_COLORS[0].value);
    const [creating, setCreating] = useState(false);
    const [createError, setCreateError] = useState('');
    const [togglingIds, setTogglingIds] = useState<Record<string, boolean>>({});
    const quickAddInputRef = useRef<HTMLInputElement>(null);

    const firstName = user?.fullName?.trim().split(/\s+/)[0] || user?.email || 'there';

    const fetchDashboard = useCallback(async () => {
        const hKey = 'habits:active';
        const lKey = `ledger:${todayStr}`;
        const hasCache = Boolean(getCachedValue(hKey) && getCachedValue(lKey));
        try {
            setError('');
            if (!hasCache) {
                setLoading(true);
            }
            const tzOffset = getClientTzOffsetParam();
            const [habitsRes, ledgerRes] = await Promise.all([
                api.get<Habit[]>('/habits'),
                api.get<LedgerSummary>(`/analytics/ledger?today=${todayStr}&tzOffset=${tzOffset}`),
            ]);
            setHabits(habitsRes.data);
            setLedger(ledgerRes.data);
            setCachedValue(hKey, habitsRes.data);
            setCachedValue(lKey, ledgerRes.data);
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
            invalidateAllHabitCaches();
            await fetchDashboard();
        } catch (err) {
            setCreateError(extractApiError(err, 'Failed to create habit.'));
        } finally {
            setCreating(false);
        }
    };

    const handleToggleHabit = async (habitId: string) => {
        if (!ledger || togglingIds[habitId]) return;

        const existingItem = ledger.habits.find((h) => h.habitId === habitId);
        if (!existingItem) return;

        setActionError('');
        const nextDone = !existingItem.completedToday;
        const optimisticItem: HabitLedgerItem = {
            ...existingItem,
            completedToday: nextDone,
            currentStreak: nextDone
                ? existingItem.currentStreak + 1
                : Math.max(0, existingItem.currentStreak - 1),
            last7Days: existingItem.last7Days.map((d, idx) =>
                idx === existingItem.last7Days.length - 1 ? { ...d, completed: nextDone } : d
            ),
        };

        setLedger((prev) => {
            if (!prev) return prev;
            const next = recalculateLedgerMetrics(prev, optimisticItem, habits);
            setCachedValue(`ledger:${todayStr}`, next);
            return next;
        });

        setTogglingIds((prev) => ({ ...prev, [habitId]: true }));

        try {
            const res = await api.post<ToggleCompletionResponse>('/completions/toggle', {
                habitId,
                date: todayStr,
                today: todayStr,
            });

            if (res.data.habitSummary) {
                const authoritative = res.data.habitSummary;
                setLedger((prev) => {
                    if (!prev) return prev;
                    const next = recalculateLedgerMetrics(prev, authoritative, habits);
                    setCachedValue(`ledger:${todayStr}`, next);
                    return next;
                });
            }

            invalidateHabitAnalyticsCaches(habitId);
            pulseSavedIndicator();
        } catch (err) {
            // Roll back ONLY this habit item without clobbering concurrent toggles on other rows
            setLedger((prev) => {
                if (!prev) return prev;
                const reverted = recalculateLedgerMetrics(prev, existingItem, habits);
                setCachedValue(`ledger:${todayStr}`, reverted);
                return reverted;
            });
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
                eyebrow={formatHeaderDateLabel(todayDate)}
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
                                        className="flex-1 rounded border-[1.5px] border-border-token bg-page px-3.5 py-2 text-sm text-main placeholder:text-muted transition-[border-color,box-shadow,background-color] duration-150 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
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
                                    <div className="flex items-center gap-2.5">
                                        <span className="text-xs text-secondary">Marker color:</span>
                                        <ColorSwatchPicker
                                            value={newHabitColor}
                                            onChange={setNewHabitColor}
                                            label="Habit marker color"
                                        />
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
                            accent="mint"
                        />
                        <MetricCard
                            label="7-day consistency"
                            value={<AnimatedNumber value={sevenDayRate} suffix="%" />}
                            icon={Activity}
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
                                    surface="card"
                                    padding="sm"
                                    className="border-mint-surface/50 flex items-center justify-between gap-3"
                                >
                                    <div className="flex items-center gap-2.5">
                                        <ShieldCheck className="h-[18px] w-[18px] text-mint-text shrink-0" aria-hidden="true" />
                                        <span className="text-sm font-semibold text-main">All habits logged for today.</span>
                                    </div>
                                    <span className="font-mono text-xs font-bold text-mint-text tabular-nums">100%</span>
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
                                            className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-mint-text uppercase"
                                            aria-live="polite"
                                        >
                                            <Check className="h-3 w-3" aria-hidden="true" />
                                            <span>Saved</span>
                                        </motion.span>
                                    )}
                                </AnimatePresence>
                                <span className="font-mono text-[11px] text-muted uppercase tracking-wider">Last 7 days</span>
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
                                                        ? 'border-border-token bg-subtle hover:border-secondary/40'
                                                        : 'border-border-token bg-card hover:border-accent/70 hover:bg-elevated/40'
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
                                                                ? 'border-mint-surface bg-mint-surface text-on-mint'
                                                                : 'border-muted bg-page text-transparent group-hover:border-accent'
                                                        )}
                                                        aria-hidden="true"
                                                    >
                                                        <CheckmarkDraw checked={done} className="h-4 w-4" />
                                                    </span>

                                                    <div className="flex flex-col gap-1 min-w-0">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <span
                                                                className="h-2.5 w-2.5 rounded-full shrink-0 border border-border-token"
                                                                style={{ backgroundColor: habit.color || '#388186' }}
                                                                aria-hidden="true"
                                                            />
                                                            <HabitIcon icon={habit.icon} className="h-3.5 w-3.5 text-secondary shrink-0" />
                                                            <span className="truncate max-w-full">
                                                                <span
                                                                    data-completed={done ? 'true' : 'false'}
                                                                    className={clsx(
                                                                        'habit-title-strike text-base font-semibold',
                                                                        done ? 'text-secondary' : 'text-main'
                                                                    )}
                                                                >
                                                                    {habit.name}
                                                                </span>
                                                            </span>
                                                        </div>

                                                        <div className="flex flex-wrap items-center gap-3">
                                                            <span className="font-mono text-xs text-muted tabular-nums">
                                                                <AnimatedNumber value={streak} />d streak
                                                            </span>

                                                            {/* Mobile compact 7-day completion dots */}
                                                            <div
                                                                className="flex sm:hidden items-center gap-1"
                                                                aria-hidden="true"
                                                            >
                                                                {last7.map((day) => (
                                                                    <span
                                                                        key={day.date}
                                                                        className={clsx(
                                                                            'h-2 w-2 rounded-full transition-[background-color,transform] duration-180 ease-out',
                                                                            day.completed ? 'bg-mint-surface' : 'bg-border-token'
                                                                        )}
                                                                    />
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </button>

                                                <div className="flex items-center gap-3 shrink-0">
                                                    {/* Desktop 7-day completion dots */}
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
                                                                            ? 'bg-mint-surface scale-100'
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
                                                        className="flex h-7 w-7 items-center justify-center rounded border border-transparent text-muted opacity-75 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 hover:border-border-token hover:bg-page hover:text-main transition-[opacity,background-color,border-color,color] duration-150"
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
