import { useState, useEffect, useCallback } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import { CheckCheck, Zap, CheckSquare } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { format, eachDayOfInterval, subDays } from 'date-fns';
import clsx from 'clsx';
import api, { extractApiError } from '../lib/api';
import { getClientTzOffsetParam, parseDateOnlyLocal } from '../lib/dates';
import { MOTION_DURATION, NAV_PILL_TRANSITION } from '../lib/motion';
import { getCachedValue, setCachedValue } from '../lib/queryCache';
import { useTodayString } from '../lib/useToday';
import { usePageMeta } from '../lib/usePageMeta';
import type { AnalyticsOverview } from '../types';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { MetricCard } from '../components/ui/MetricCard';
import { PageHeader } from '../components/ui/PageHeader';
import { Panel } from '../components/ui/Panel';
import { ErrorBanner, LoadingState } from '../components/ui/StateViews';
import Analytics11 from '../components/Analytics11';

type RangeOption = 7 | 14 | 30;

interface ChartTooltipPayloadItem {
    value?: number;
    payload?: {
        fullLabel?: string;
    };
}

const StatsTooltip = ({
    active,
    payload,
}: {
    active?: boolean;
    payload?: ChartTooltipPayloadItem[];
}) => {
    if (!active || !payload || payload.length === 0) return null;
    const item = payload[0];
    const count = item.value ?? 0;

    return (
        <div className="rounded border-[1.5px] border-border-token bg-card px-3 py-2 text-xs text-main transition-opacity duration-150">
            <p className="font-mono text-[11px] text-secondary">{item.payload?.fullLabel}</p>
            <p className="font-mono font-bold text-mint-text mt-0.5 tabular-nums">
                {count} {count === 1 ? 'completion' : 'completions'}
            </p>
        </div>
    );
};

const StatsPage = () => {
    usePageMeta({
        title: 'HabitFlow | Statistics',
        description: 'View completion trends, 16-week consistency heatmaps, and cohort retention.',
        noIndex: true,
    });
    const prefersReducedMotion = useReducedMotion();
    const todayStr = useTodayString();
    const today = parseDateOnlyLocal(todayStr);
    const cacheKey = `stats:${todayStr}`;

    const [stats, setStats] = useState<AnalyticsOverview | null>(
        () => getCachedValue<AnalyticsOverview>(cacheKey) ?? null
    );
    const [loading, setLoading] = useState(() => !getCachedValue(cacheKey));
    const [error, setError] = useState('');
    const [timeRange, setTimeRange] = useState<RangeOption>(7);
    const [inspectedDay, setInspectedDay] = useState<{ label: string; count: number } | null>(null);

    const fetchStats = useCallback(async () => {
        const key = `stats:${todayStr}`;
        const hasCache = Boolean(getCachedValue<AnalyticsOverview>(key));
        try {
            setError('');
            if (!hasCache) {
                setLoading(true);
            }
            const tzOffset = getClientTzOffsetParam();
            const res = await api.get<AnalyticsOverview>(
                `/analytics/overview?today=${todayStr}&tzOffset=${tzOffset}`
            );
            setStats(res.data);
            setCachedValue(key, res.data);
        } catch (err) {
            setError(extractApiError(err, 'Unable to load statistics.'));
        } finally {
            setLoading(false);
        }
    }, [todayStr]);

    useEffect(() => {
        void fetchStats();
    }, [fetchStats]);

    const activitySlice = stats ? stats.recentActivity.slice(-timeRange) : [];
    const activeHabits = stats?.activeHabits ?? 0;

    // Prefer backend creation-date-aware range metrics; fallback cleanly if omitted
    const backendRangeMetric = stats?.rangeMetrics?.[timeRange];
    const rangeCompletions =
        backendRangeMetric?.completions ?? activitySlice.reduce((sum, item) => sum + item.count, 0);
    const rangeConsistency =
        backendRangeMetric?.consistency ??
        (activeHabits * timeRange > 0
            ? Math.min(100, Math.round((rangeCompletions / (activeHabits * timeRange)) * 100))
            : 0);

    const hasActivityInRange = activitySlice.some((item) => item.count > 0);

    const chartData = activitySlice.map((item) => {
        const localDate = parseDateOnlyLocal(item.date);
        return {
            date: item.date,
            shortLabel: format(localDate, timeRange === 30 ? 'M/d' : 'MMM d'),
            fullLabel: format(localDate, 'EEE, MMM d, yyyy'),
            count: item.count,
        };
    });

    const sixteenWeeksDays = eachDayOfInterval({
        start: subDays(today, 111),
        end: today,
    });

    const getHeatmapTone = (count: number): { className: string; levelLabel: string } => {
        if (count === 0) {
            return {
                className: 'bg-subtle border-border-token',
                levelLabel: 'None',
            };
        }
        if (activeHabits > 0 && count >= activeHabits) {
            return {
                className: 'bg-mint-surface border-mint-surface text-on-mint',
                levelLabel: 'Full day',
            };
        }
        if (count >= 3) {
            return {
                className: 'bg-accent border-accent text-on-accent',
                levelLabel: 'High',
            };
        }
        return {
            className: 'bg-accent/55 border-accent/70',
            levelLabel: 'Partial',
        };
    };

    return (
        <div className="flex w-full min-w-0 flex-col gap-8">
            <PageHeader
                eyebrow={`ANALYTICS · ${today.getFullYear()}`}
                title="Statistics"
                actions={
                    <LayoutGroup id="stats-range">
                        <div
                            className="inline-flex rounded border-[1.5px] border-border-token bg-subtle p-1"
                            role="tablist"
                            aria-label="Statistics time range"
                        >
                            {([7, 14, 30] as RangeOption[]).map((range) => {
                                const selected = timeRange === range;
                                return (
                                    <button
                                        key={range}
                                        type="button"
                                        role="tab"
                                        aria-selected={selected}
                                        onClick={() => setTimeRange(range)}
                                        className={clsx(
                                            'relative rounded-sm px-3 py-1.5 text-xs font-semibold transition-colors duration-150 cursor-pointer',
                                            selected ? 'text-on-accent' : 'text-secondary hover:text-main'
                                        )}
                                    >
                                        {selected && (
                                            <motion.span
                                                layoutId="stats-range-pill"
                                                transition={NAV_PILL_TRANSITION}
                                                className="absolute inset-0 rounded-sm bg-accent"
                                                aria-hidden="true"
                                            />
                                        )}
                                        <span className="relative z-10">{range} days</span>
                                    </button>
                                );
                            })}
                        </div>
                    </LayoutGroup>
                }
            />

            <AnimatePresence initial={false}>
                {error && <ErrorBanner key="stats-err" message={error} onRetry={fetchStats} />}
            </AnimatePresence>

            {loading ? (
                <LoadingState label="Loading statistics" />
            ) : stats ? (
                <>
                    {/* 3-Metric Strip */}
                    <section className="grid grid-cols-1 sm:grid-cols-3 gap-4" aria-label="Overview metrics">
                        <MetricCard
                            label={`Completions (${timeRange}d)`}
                            value={<AnimatedNumber value={rangeCompletions} />}
                            icon={CheckCheck}
                            hint={`Month total: ${stats.totalCompletions}`}
                        />
                        <MetricCard
                            label={`Consistency (${timeRange}d)`}
                            value={<AnimatedNumber value={rangeConsistency} suffix="%" />}
                            icon={Zap}
                            accent="mint"
                            hint={`Month score: ${stats.focusScore}%`}
                            progressRatio={rangeConsistency / 100}
                        />
                        <MetricCard
                            label="Active habits"
                            value={<AnimatedNumber value={stats.activeHabits} />}
                            icon={CheckSquare}
                        />
                    </section>

                    {/* Daily Completions Bar Chart */}
                    <Panel surface="card" padding="lg" className="flex flex-col gap-5">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="font-display text-xl font-semibold text-main">Daily completions</h2>
                            <span className="font-mono text-[11px] text-muted uppercase tracking-wider">
                                LAST {timeRange} DAYS
                            </span>
                        </div>

                        {!hasActivityInRange ? (
                            <div className="py-12 px-4 text-center rounded border border-dashed border-border-token bg-subtle">
                                <p className="text-sm font-semibold text-main">
                                    No completions recorded in the last {timeRange} days
                                </p>
                                <p className="text-xs text-secondary mt-1">
                                    Log habits on your Dashboard or Habit Board to see daily completion trends here.
                                </p>
                            </div>
                        ) : (
                            <div className="h-56 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={chartData} margin={{ top: 10, right: 8, left: -24, bottom: 0 }}>
                                        <XAxis
                                            dataKey="shortLabel"
                                            interval={timeRange === 30 ? 4 : timeRange === 14 ? 1 : 0}
                                            tickLine={false}
                                            axisLine={{ stroke: 'var(--border-color)' }}
                                            tick={{ fill: 'var(--text-secondary)', fontSize: 11, fontFamily: 'Space Mono' }}
                                        />
                                        <YAxis
                                            allowDecimals={false}
                                            tickLine={false}
                                            axisLine={false}
                                            tick={{ fill: 'var(--text-secondary)', fontSize: 11, fontFamily: 'Space Mono' }}
                                        />
                                        <Tooltip
                                            cursor={{ fill: 'var(--bg-elevated)', opacity: 0.5 }}
                                            content={<StatsTooltip />}
                                        />
                                        <Bar
                                            dataKey="count"
                                            radius={[3, 3, 0, 0]}
                                            maxBarSize={36}
                                            isAnimationActive={!prefersReducedMotion}
                                            animationDuration={MOTION_DURATION.chartMs}
                                            animationEasing="ease-out"
                                        >
                                            {chartData.map((entry) => {
                                                const isFullDay = activeHabits > 0 && entry.count >= activeHabits;
                                                return (
                                                    <Cell
                                                        key={entry.date}
                                                        fill={isFullDay ? 'var(--accent-mint)' : 'var(--accent-teal)'}
                                                        stroke={isFullDay ? 'var(--accent-teal)' : 'none'}
                                                        strokeWidth={isFullDay ? 1 : 0}
                                                    />
                                                );
                                            })}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </Panel>

                    {/* 16-week Consistency Matrix */}
                    <Panel surface="card" padding="lg" className="flex flex-col gap-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                                <h2 className="font-display text-xl font-semibold text-main">16-week consistency grid</h2>
                                <div className="min-h-[18px] mt-0.5">
                                    <AnimatePresence mode="wait" initial={false}>
                                        <motion.p
                                            key={inspectedDay ? `${inspectedDay.label}-${inspectedDay.count}` : 'idle'}
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            exit={{ opacity: 0 }}
                                            transition={{ duration: 0.12 }}
                                            className="font-mono text-xs text-muted tabular-nums"
                                        >
                                            {inspectedDay
                                                ? `${inspectedDay.label}: ${inspectedDay.count} ${inspectedDay.count === 1 ? 'completion' : 'completions'}`
                                                : 'Hover or focus a day cell to inspect its completion count.'}
                                        </motion.p>
                                    </AnimatePresence>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 font-mono text-xs text-muted shrink-0">
                                <span>0</span>
                                <span
                                    className="h-3.5 w-3.5 rounded-sm bg-subtle border border-border-token"
                                    title="0 completions"
                                />
                                <span
                                    className="h-3.5 w-3.5 rounded-sm bg-accent/55 border border-accent/70"
                                    title="1-2 completions"
                                />
                                <span
                                    className="h-3.5 w-3.5 rounded-sm bg-accent border border-accent"
                                    title="3+ completions"
                                />
                                <span
                                    className="h-3.5 w-3.5 rounded-sm bg-mint-surface border border-mint-surface"
                                    title="All active habits"
                                />
                                <span>All</span>
                            </div>
                        </div>

                        <div className="w-full min-w-0 overflow-x-auto pb-1">
                            <div className="grid grid-cols-16 gap-1.5 min-w-[496px]">
                                {sixteenWeeksDays.map((day) => {
                                    const dateStr = format(day, 'yyyy-MM-dd');
                                    const count = stats.heatmapData[dateStr] || 0;
                                    const label = format(day, 'MMM d, yyyy');
                                    const tone = getHeatmapTone(count);

                                    return (
                                        <button
                                            key={dateStr}
                                            type="button"
                                            onClick={() => setInspectedDay({ label, count })}
                                            onMouseEnter={() => setInspectedDay({ label, count })}
                                            onFocus={() => setInspectedDay({ label, count })}
                                            title={`${label}: ${count} completions (${tone.levelLabel})`}
                                            aria-label={`${label}: ${count} completions (${tone.levelLabel})`}
                                            className={clsx(
                                                'relative h-6 w-full min-w-[24px] overflow-hidden rounded-sm border flex items-center justify-center font-mono text-[10px] leading-none transition-[background-color,border-color,transform] duration-150 hover:border-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer',
                                                tone.className
                                            )}
                                        >
                                            <span className="sr-only">{count}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </Panel>

                    {/* Cohort Retention Matrix */}
                    <Analytics11 />
                </>
            ) : null}
        </div>
    );
};

export default StatsPage;
