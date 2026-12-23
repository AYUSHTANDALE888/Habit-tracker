import { useState, useEffect, useCallback } from 'react';
import { CheckCheck, Zap, CheckSquare } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { format, eachDayOfInterval, subDays } from 'date-fns';
import clsx from 'clsx';
import api, { extractApiError } from '../lib/api';
import { parseDateOnlyLocal, toLocalDateString } from '../lib/dates';
import type { AnalyticsOverview } from '../types';
import { MetricCard } from '../components/ui/MetricCard';
import { PageHeader } from '../components/ui/PageHeader';
import { Panel } from '../components/ui/Panel';
import { ErrorBanner, LoadingState } from '../components/ui/StateViews';
import Analytics11 from '../components/Analytics11';

type RangeOption = 7 | 14 | 30;

const StatsPage = () => {
    const [stats, setStats] = useState<AnalyticsOverview | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [timeRange, setTimeRange] = useState<RangeOption>(7);
    const [inspectedDay, setInspectedDay] = useState<{ label: string; count: number } | null>(null);

    const today = new Date();
    const todayStr = toLocalDateString(today);

    const fetchStats = useCallback(async () => {
        try {
            setError('');
            setLoading(true);
            const res = await api.get<AnalyticsOverview>(`/analytics/overview?today=${todayStr}`);
            setStats(res.data);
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
    const rangeCompletions = activitySlice.reduce((sum, item) => sum + item.count, 0);
    const activeHabits = stats?.activeHabits ?? 0;
    const possibleInRange = activeHabits * timeRange;
    const rangeConsistency =
        possibleInRange > 0 ? Math.min(100, Math.round((rangeCompletions / possibleInRange) * 100)) : 0;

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

    // 16-week rolling calendar (112 days ending today)
    const sixteenWeeksDays = eachDayOfInterval({
        start: subDays(today, 111),
        end: today,
    });

    const getHeatmapTone = (count: number): { className: string; levelLabel: string } => {
        if (count === 0) {
            return {
                className: 'bg-subtle border-warm-border',
                levelLabel: 'None',
            };
        }
        if (activeHabits > 0 && count >= activeHabits) {
            return {
                className: 'bg-ochre border-ochre text-white',
                levelLabel: 'Full day',
            };
        }
        if (count >= 3) {
            return {
                className: 'bg-ochre/70 border-ochre/70',
                levelLabel: 'High',
            };
        }
        return {
            className: 'bg-ochre/35 border-ochre/45',
            levelLabel: 'Partial',
        };
    };

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                eyebrow={`ANALYTICS · ${today.getFullYear()}`}
                title="Statistics"
                actions={
                    <div
                        className="inline-flex rounded border-[1.5px] border-warm-border bg-sidebar p-1"
                        role="tablist"
                        aria-label="Statistics time range"
                    >
                        {([7, 14, 30] as RangeOption[]).map((range) => (
                            <button
                                key={range}
                                type="button"
                                role="tab"
                                aria-selected={timeRange === range}
                                onClick={() => setTimeRange(range)}
                                className={clsx(
                                    'rounded-sm px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                                    timeRange === range
                                        ? 'border border-warm-border bg-card text-main'
                                        : 'text-muted hover:text-main'
                                )}
                            >
                                {range} days
                            </button>
                        ))}
                    </div>
                }
            />

            {error && <ErrorBanner message={error} onRetry={fetchStats} />}

            {loading ? (
                <LoadingState label="Loading statistics" />
            ) : stats ? (
                <>
                    {/* 3-Metric Strip */}
                    <section className="grid grid-cols-1 sm:grid-cols-3 gap-4" aria-label="Overview metrics">
                        <MetricCard
                            label={`Completions (${timeRange}d)`}
                            value={rangeCompletions}
                            icon={CheckCheck}
                            hint={`Month total: ${stats.totalCompletions}`}
                        />
                        <MetricCard
                            label={`Consistency (${timeRange}d)`}
                            value={`${rangeConsistency}%`}
                            icon={Zap}
                            accent="ochre"
                            hint={`Month score: ${stats.focusScore}%`}
                        />
                        <MetricCard
                            label="Active habits"
                            value={stats.activeHabits}
                            icon={CheckSquare}
                        />
                    </section>

                    {/* Daily Completions Bar Chart */}
                    <Panel surface="card" padding="lg" className="flex flex-col gap-5">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="font-display text-xl font-semibold text-main">Daily completions</h2>
                            <span className="font-mono text-xs text-muted uppercase">LAST {timeRange} DAYS</span>
                        </div>

                        {!hasActivityInRange ? (
                            <div className="py-12 px-4 text-center rounded border border-dashed border-warm-border bg-sidebar">
                                <p className="text-sm font-semibold text-main">No completions recorded in the last {timeRange} days</p>
                                <p className="text-xs text-muted mt-1">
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
                                            axisLine={{ stroke: 'var(--border-warm)' }}
                                            tick={{ fill: 'var(--text-muted)', fontSize: 11, fontFamily: 'Space Mono' }}
                                        />
                                        <YAxis
                                            allowDecimals={false}
                                            tickLine={false}
                                            axisLine={false}
                                            tick={{ fill: 'var(--text-muted)', fontSize: 11, fontFamily: 'Space Mono' }}
                                        />
                                        <Tooltip
                                            cursor={{ fill: 'var(--bg-subtle)', opacity: 0.6 }}
                                            contentStyle={{
                                                backgroundColor: 'var(--bg-card)',
                                                border: '1.5px solid var(--border-warm)',
                                                borderRadius: '6px',
                                                color: 'var(--text-main)',
                                                fontSize: '12px',
                                            }}
                                            labelFormatter={(_, payload) =>
                                                payload?.[0]?.payload?.fullLabel || ''
                                            }
                                            formatter={(value) => [`${value ?? 0}`, 'Completions']}
                                        />
                                        <Bar dataKey="count" radius={[3, 3, 0, 0]} maxBarSize={36}>
                                            {chartData.map((entry) => {
                                                const isFullDay = activeHabits > 0 && entry.count >= activeHabits;
                                                return (
                                                    <Cell
                                                        key={entry.date}
                                                        fill={isFullDay ? 'var(--accent-ochre)' : 'var(--ink-primary)'}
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
                                <p className="font-mono text-xs text-muted mt-0.5 tabular-nums">
                                    {inspectedDay
                                        ? `${inspectedDay.label}: ${inspectedDay.count} ${inspectedDay.count === 1 ? 'completion' : 'completions'}`
                                        : 'Hover or focus a day cell to inspect its completion count.'}
                                </p>
                            </div>
                            <div className="flex items-center gap-2 font-mono text-xs text-muted shrink-0">
                                <span>0</span>
                                <span className="h-3.5 w-3.5 rounded-sm bg-subtle border border-warm-border" title="0 completions" />
                                <span className="h-3.5 w-3.5 rounded-sm bg-ochre/35 border border-ochre/45" title="1-2 completions" />
                                <span className="h-3.5 w-3.5 rounded-sm bg-ochre/70 border border-ochre/70" title="3+ completions" />
                                <span className="h-3.5 w-3.5 rounded-sm bg-ochre border border-ochre" title="All active habits" />
                                <span>All</span>
                            </div>
                        </div>

                        <div className="grid grid-cols-16 gap-1.5">
                            {sixteenWeeksDays.map((day) => {
                                const dateStr = format(day, 'yyyy-MM-dd');
                                const count = stats.heatmapData[dateStr] || 0;
                                const label = format(day, 'MMM d, yyyy');
                                const tone = getHeatmapTone(count);

                                return (
                                    <button
                                        key={dateStr}
                                        type="button"
                                        onMouseEnter={() => setInspectedDay({ label, count })}
                                        onFocus={() => setInspectedDay({ label, count })}
                                        title={`${label}: ${count} completions (${tone.levelLabel})`}
                                        aria-label={`${label}: ${count} completions (${tone.levelLabel})`}
                                        className={clsx(
                                            'h-5 rounded-sm border flex items-center justify-center font-mono text-[10px] leading-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ochre cursor-default',
                                            tone.className
                                        )}
                                    >
                                        <span className="sr-only">{count}</span>
                                    </button>
                                );
                            })}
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
