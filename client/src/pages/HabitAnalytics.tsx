import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Flame, CheckCircle2, Trophy, TrendingUp } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { format, subDays, eachDayOfInterval } from 'date-fns';
import clsx from 'clsx';
import api, { extractApiError } from '../lib/api';
import { getClientTzOffsetParam, parseDateOnlyLocal } from '../lib/dates';
import { MOTION_DURATION } from '../lib/motion';
import { getCachedValue, setCachedValue } from '../lib/queryCache';
import { useTodayString } from '../lib/useToday';
import { usePageMeta } from '../lib/usePageMeta';
import type { Habit, HabitStats } from '../types';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { HabitIcon } from '../components/ui/HabitIcon';
import { MetricCard } from '../components/ui/MetricCard';
import { Panel } from '../components/ui/Panel';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/StateViews';

interface HabitTooltipPayloadItem {
    value?: number;
    payload?: {
        fullLabel?: string;
    };
}

interface CachedHabitAnalytics {
    habit: Habit;
    stats: HabitStats;
    heatmapData: Record<string, number>;
}

const HabitChartTooltip = ({
    active,
    payload,
}: {
    active?: boolean;
    payload?: HabitTooltipPayloadItem[];
}) => {
    if (!active || !payload || payload.length === 0) return null;
    const item = payload[0];
    const done = Number(item.value) === 1;

    return (
        <div className="rounded border-[1.5px] border-border-token bg-card px-3 py-2 text-xs text-main transition-opacity duration-150">
            <p className="font-mono text-[11px] text-secondary">{item.payload?.fullLabel}</p>
            <p className={clsx('font-mono font-bold mt-0.5', done ? 'text-mint-text' : 'text-muted')}>
                {done ? 'Completed' : 'Missed'}
            </p>
        </div>
    );
};

const HabitAnalytics = () => {
    const { id } = useParams<{ id: string }>();
    const prefersReducedMotion = useReducedMotion();
    const todayStr = useTodayString();
    const today = parseDateOnlyLocal(todayStr);

    const cacheKey = id ? `habit:${id}:${todayStr}` : '';
    const cached = cacheKey ? getCachedValue<CachedHabitAnalytics>(cacheKey) : undefined;

    const [habit, setHabit] = useState<Habit | null>(() => cached?.habit ?? null);
    const [stats, setStats] = useState<HabitStats | null>(() => cached?.stats ?? null);

    usePageMeta({
        title: habit?.name ? `HabitFlow | ${habit.name}` : 'HabitFlow | Habit Analytics',
        description: 'Individual habit streak and 16-week completion analytics in HabitFlow.',
        noIndex: true,
    });
    const [heatmapData, setHeatmapData] = useState<Record<string, number>>(
        () => cached?.heatmapData ?? {}
    );
    const [loading, setLoading] = useState(() => !cached);
    const [notFound, setNotFound] = useState(false);
    const [error, setError] = useState('');
    const [inspectedDay, setInspectedDay] = useState<{ label: string; done: boolean } | null>(null);

    const fetchHabitAnalytics = useCallback(async () => {
        if (!id) return;
        const key = `habit:${id}:${todayStr}`;
        const hasCache = Boolean(getCachedValue<CachedHabitAnalytics>(key));
        try {
            setError('');
            setNotFound(false);
            if (!hasCache) {
                setLoading(true);
            }
            const tzOffset = getClientTzOffsetParam();
            const [habitRes, statsRes, heatmapRes] = await Promise.all([
                api.get<Habit>(`/habits/${id}`),
                api.get<HabitStats>(`/analytics/${id}/stats?today=${todayStr}&tzOffset=${tzOffset}`),
                api.get<Record<string, number>>(`/analytics/${id}/heatmap?today=${todayStr}`),
            ]);
            setHabit(habitRes.data);
            setStats(statsRes.data);
            setHeatmapData(heatmapRes.data);
            setCachedValue(key, {
                habit: habitRes.data,
                stats: statsRes.data,
                heatmapData: heatmapRes.data,
            });
        } catch (err: unknown) {
            const status = (err as { response?: { status?: number } })?.response?.status;
            if (status === 404 || status === 400) {
                setNotFound(true);
            } else {
                setError(extractApiError(err, 'Unable to load habit analytics.'));
            }
        } finally {
            setLoading(false);
        }
    }, [id, todayStr]);

    useEffect(() => {
        void fetchHabitAnalytics();
    }, [fetchHabitAnalytics]);

    if (loading) {
        return (
            <div className="flex flex-col gap-6">
                <Link
                    to="/habits"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-accent-text hover:underline transition-colors duration-150 self-start"
                >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Back to habits</span>
                </Link>
                <LoadingState label="Loading habit analytics" />
            </div>
        );
    }

    if (notFound || (!habit && !error)) {
        return (
            <div className="flex flex-col gap-6">
                <Link
                    to="/habits"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-accent-text hover:underline transition-colors duration-150 self-start"
                >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Back to habits</span>
                </Link>
                <EmptyState
                    title="Habit not found"
                    description="This habit may have been deleted or belongs to a different account."
                    action={
                        <Link
                            to="/habits"
                            className="inline-flex items-center gap-2 rounded border-[1.5px] border-b-[3px] border-accent bg-accent px-4 py-2 text-xs font-semibold text-on-accent transition-[background-color,transform] duration-150 active:translate-y-[1px]"
                        >
                            Return to habits
                        </Link>
                    }
                />
            </div>
        );
    }

    if (error || !habit) {
        return (
            <div className="flex flex-col gap-6">
                <Link
                    to="/habits"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-accent-text hover:underline transition-colors duration-150 self-start"
                >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Back to habits</span>
                </Link>
                <ErrorBanner message={error} onRetry={fetchHabitAnalytics} />
            </div>
        );
    }

    const last30Days = eachDayOfInterval({
        start: subDays(today, 29),
        end: today,
    });

    const trendData = last30Days.map((date) => {
        const dateStr = format(date, 'yyyy-MM-dd');
        const completed = (heatmapData[dateStr] || 0) > 0 ? 1 : 0;
        return {
            dateStr,
            label: format(date, 'MMM d'),
            fullLabel: format(date, 'EEE, MMM d, yyyy'),
            completed,
        };
    });

    const last16WeeksDays = eachDayOfInterval({
        start: subDays(today, 111),
        end: today,
    });

    const hasAnyCompletions = (stats?.totalCompletions ?? 0) > 0;

    return (
        <div className="flex w-full min-w-0 flex-col gap-8">
            <header className="flex flex-col gap-3">
                <Link
                    to="/habits"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-accent-text hover:underline self-start transition-colors duration-150"
                >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Back to habits</span>
                </Link>

                <div className="flex flex-col gap-1.5">
                    <span className="font-mono text-[11px] font-medium text-muted uppercase tracking-[0.12em]">
                        HABIT ANALYTICS · SINCE {format(new Date(habit.createdAt), 'MMM d, yyyy').toUpperCase()}
                        {!habit.isActive ? ' · ARCHIVED' : ''}
                    </span>
                    <div className="flex items-center gap-3">
                        <span
                            className="h-3.5 w-3.5 rounded-full border border-border-token shrink-0"
                            style={{ backgroundColor: habit.color || '#388186' }}
                            aria-hidden="true"
                        />
                        <HabitIcon icon={habit.icon} className="h-5 w-5 text-secondary shrink-0" />
                        <h1 className="font-display text-[28px] leading-[34px] sm:text-[36px] sm:leading-[42px] font-bold tracking-[-0.02em] text-main">
                            {habit.name}
                        </h1>
                    </div>
                </div>
            </header>

            {/* Metric Strip */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Habit metrics">
                <MetricCard
                    label="Current streak"
                    value={<AnimatedNumber value={stats?.currentStreak ?? 0} suffix="d" />}
                    icon={Flame}
                    accent="mint"
                />
                <MetricCard
                    label="Longest streak"
                    value={<AnimatedNumber value={stats?.longestStreak ?? 0} suffix="d" />}
                    icon={Trophy}
                />
                <MetricCard
                    label="Total completions"
                    value={<AnimatedNumber value={stats?.totalCompletions ?? 0} />}
                    icon={CheckCircle2}
                />
                <MetricCard
                    label="Success rate"
                    value={<AnimatedNumber value={stats?.successRate ?? 0} suffix="%" />}
                    icon={TrendingUp}
                    accent="teal"
                    progressRatio={(stats?.successRate ?? 0) / 100}
                />
            </section>

            {/* Last 30 Days Activity */}
            <Panel surface="card" padding="lg" className="flex flex-col gap-5">
                <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-semibold text-main">Last 30 days</h2>
                    <span className="font-mono text-[11px] text-muted uppercase tracking-wider">DAILY LOG</span>
                </div>

                {!hasAnyCompletions ? (
                    <div className="py-10 text-center border border-dashed border-border-token rounded bg-subtle">
                        <p className="text-sm font-medium text-main">No completions logged yet</p>
                        <p className="text-xs text-secondary mt-1">
                            Log this habit on the Dashboard or Habit Board to populate its 30-day history.
                        </p>
                    </div>
                ) : (
                    <div className="h-52 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={trendData} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
                                <XAxis
                                    dataKey="label"
                                    interval={4}
                                    tickLine={false}
                                    axisLine={{ stroke: 'var(--border-color)' }}
                                    tick={{ fill: 'var(--text-secondary)', fontSize: 11, fontFamily: 'Space Mono' }}
                                />
                                <YAxis
                                    domain={[0, 1]}
                                    ticks={[0, 1]}
                                    tickLine={false}
                                    axisLine={false}
                                    tick={{ fill: 'var(--text-secondary)', fontSize: 11, fontFamily: 'Space Mono' }}
                                />
                                <Tooltip
                                    cursor={{ fill: 'var(--bg-elevated)', opacity: 0.5 }}
                                    content={<HabitChartTooltip />}
                                />
                                <Bar
                                    dataKey="completed"
                                    radius={[3, 3, 0, 0]}
                                    maxBarSize={18}
                                    isAnimationActive={!prefersReducedMotion}
                                    animationDuration={MOTION_DURATION.chartMs}
                                    animationEasing="ease-out"
                                >
                                    {trendData.map((entry) => (
                                        <Cell
                                            key={entry.dateStr}
                                            fill={entry.completed ? 'var(--accent-teal)' : 'var(--border-color)'}
                                        />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                )}
            </Panel>

            {/* 16-week Consistency Grid */}
            <Panel surface="card" padding="lg" className="flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <h2 className="font-display text-xl font-semibold text-main">16-week consistency grid</h2>
                        <div className="min-h-[18px] mt-0.5">
                            <AnimatePresence mode="wait" initial={false}>
                                <motion.p
                                    key={inspectedDay ? `${inspectedDay.label}-${inspectedDay.done}` : 'idle'}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: 0.12 }}
                                    className="font-mono text-xs text-muted"
                                >
                                    {inspectedDay
                                        ? `${inspectedDay.label}: ${inspectedDay.done ? 'Completed' : 'Missed'}`
                                        : 'Hover or focus a day cell to inspect status.'}
                                </motion.p>
                            </AnimatePresence>
                        </div>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-xs text-muted shrink-0">
                        <span className="inline-flex items-center gap-1.5">
                            <span className="h-3 w-3 rounded-sm bg-subtle border border-border-token" aria-hidden="true" />
                            <span>Missed</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                            <span className="h-3 w-3 rounded-sm bg-mint-surface border border-mint-surface" aria-hidden="true" />
                            <span>Completed</span>
                        </span>
                    </div>
                </div>

                <div className="w-full min-w-0 overflow-x-auto pb-1">
                    <div className="grid grid-cols-16 gap-1.5 min-w-[496px]">
                        {last16WeeksDays.map((day) => {
                            const dateStr = format(day, 'yyyy-MM-dd');
                            const done = (heatmapData[dateStr] || 0) > 0;
                            const shortDate = format(day, 'MMM d, yyyy');
                            const label = `${shortDate}: ${done ? 'Completed' : 'Missed'}`;

                            return (
                                <button
                                    key={dateStr}
                                    type="button"
                                    onClick={() => setInspectedDay({ label: shortDate, done })}
                                    onMouseEnter={() => setInspectedDay({ label: shortDate, done })}
                                    onFocus={() => setInspectedDay({ label: shortDate, done })}
                                    title={label}
                                    aria-label={label}
                                    className={clsx(
                                        'relative h-6 w-full min-w-[24px] overflow-hidden rounded-sm border transition-[background-color,border-color] duration-150 hover:border-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer',
                                        done
                                            ? 'bg-mint-surface border-mint-surface'
                                            : 'bg-subtle border-border-token'
                                    )}
                                />
                            );
                        })}
                    </div>
                </div>
            </Panel>
        </div>
    );
};

export default HabitAnalytics;
