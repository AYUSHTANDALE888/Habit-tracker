import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Flame, CheckCircle2, Trophy, TrendingUp } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { format, subDays, eachDayOfInterval } from 'date-fns';
import clsx from 'clsx';
import api, { extractApiError } from '../lib/api';
import { toLocalDateString } from '../lib/dates';
import type { Habit, HabitStats } from '../types';
import { MetricCard } from '../components/ui/MetricCard';
import { Panel } from '../components/ui/Panel';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/StateViews';

const HabitAnalytics = () => {
    const { id } = useParams<{ id: string }>();
    const [habit, setHabit] = useState<Habit | null>(null);
    const [stats, setStats] = useState<HabitStats | null>(null);
    const [heatmapData, setHeatmapData] = useState<Record<string, number>>({});
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);
    const [error, setError] = useState('');

    const todayStr = toLocalDateString(new Date());

    const fetchHabitAnalytics = useCallback(async () => {
        if (!id) return;
        try {
            setError('');
            setNotFound(false);
            setLoading(true);
            const [habitRes, statsRes, heatmapRes] = await Promise.all([
                api.get<Habit>(`/habits/${id}`),
                api.get<HabitStats>(`/analytics/${id}/stats?today=${todayStr}`),
                api.get<Record<string, number>>(`/analytics/${id}/heatmap?today=${todayStr}`),
            ]);
            setHabit(habitRes.data);
            setStats(statsRes.data);
            setHeatmapData(heatmapRes.data);
        } catch (err: unknown) {
            const status = (err as { response?: { status?: number } })?.response?.status;
            if (status === 404) {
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
                    className="inline-flex items-center gap-2 text-xs font-semibold text-muted hover:text-main self-start"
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
                    className="inline-flex items-center gap-2 text-xs font-semibold text-muted hover:text-main self-start"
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
                            className="inline-flex items-center gap-2 rounded border-[1.5px] border-b-[3px] border-ink bg-ink px-4 py-2 text-xs font-semibold text-on-ink"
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
                    className="inline-flex items-center gap-2 text-xs font-semibold text-muted hover:text-main self-start"
                >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Back to habits</span>
                </Link>
                <ErrorBanner message={error} onRetry={fetchHabitAnalytics} />
            </div>
        );
    }

    const today = new Date();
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
            completed,
        };
    });

    const last16WeeksDays = eachDayOfInterval({
        start: subDays(today, 111),
        end: today,
    });

    const hasAnyCompletions = (stats?.totalCompletions ?? 0) > 0;

    return (
        <div className="flex flex-col gap-8">
            <header className="flex flex-col gap-3">
                <Link
                    to="/habits"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-muted hover:text-main self-start transition-colors"
                >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Back to habits</span>
                </Link>

                <div className="flex flex-col gap-1">
                    <span className="font-mono text-xs text-ochre uppercase tracking-wider">
                        HABIT ANALYTICS · SINCE {format(new Date(habit.createdAt), 'MMM d, yyyy').toUpperCase()}
                    </span>
                    <div className="flex items-center gap-3">
                        <span
                            className="h-3.5 w-3.5 rounded-full border border-warm-border shrink-0"
                            style={{ backgroundColor: habit.color || '#9B4500' }}
                            aria-hidden="true"
                        />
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
                    value={`${stats?.currentStreak ?? 0}d`}
                    icon={Flame}
                    accent="ochre"
                />
                <MetricCard
                    label="Longest streak"
                    value={`${stats?.longestStreak ?? 0}d`}
                    icon={Trophy}
                />
                <MetricCard
                    label="Total completions"
                    value={stats?.totalCompletions ?? 0}
                    icon={CheckCircle2}
                />
                <MetricCard
                    label="Success rate"
                    value={`${stats?.successRate ?? 0}%`}
                    icon={TrendingUp}
                />
            </section>

            {/* Last 30 Days Activity */}
            <Panel surface="card" padding="lg" className="flex flex-col gap-5">
                <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-semibold text-main">Last 30 days</h2>
                    <span className="font-mono text-xs text-muted uppercase">DAILY LOG</span>
                </div>

                {!hasAnyCompletions ? (
                    <div className="py-10 text-center border border-dashed border-warm-border rounded bg-sidebar">
                        <p className="text-sm font-medium text-main">No completions logged yet</p>
                        <p className="text-xs text-muted mt-1">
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
                                    axisLine={{ stroke: 'var(--border-warm)' }}
                                    tick={{ fill: 'var(--text-muted)', fontSize: 11, fontFamily: 'Space Mono' }}
                                />
                                <YAxis
                                    domain={[0, 1]}
                                    ticks={[0, 1]}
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
                                    formatter={(val) => [Number(val) === 1 ? 'Completed' : 'Missed', 'Status']}
                                />
                                <Bar dataKey="completed" radius={[3, 3, 0, 0]} maxBarSize={18}>
                                    {trendData.map((entry) => (
                                        <Cell
                                            key={entry.dateStr}
                                            fill={entry.completed ? 'var(--accent-ochre)' : 'var(--border-warm)'}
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
                    <h2 className="font-display text-xl font-semibold text-main">16-week consistency grid</h2>
                    <div className="flex items-center gap-3 font-mono text-xs text-muted">
                        <span className="inline-flex items-center gap-1.5">
                            <span className="h-3 w-3 rounded-sm bg-subtle border border-warm-border" aria-hidden="true" />
                            <span>Missed</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                            <span className="h-3 w-3 rounded-sm bg-ochre" aria-hidden="true" />
                            <span>Completed</span>
                        </span>
                    </div>
                </div>

                <div className="grid grid-cols-16 gap-1.5">
                    {last16WeeksDays.map((day) => {
                        const dateStr = format(day, 'yyyy-MM-dd');
                        const done = (heatmapData[dateStr] || 0) > 0;
                        const label = `${format(day, 'MMM d, yyyy')}: ${done ? 'Completed' : 'Missed'}`;

                        return (
                            <div
                                key={dateStr}
                                title={label}
                                aria-label={label}
                                className={clsx(
                                    'h-4 sm:h-5 rounded-sm border',
                                    done
                                        ? 'bg-ochre border-ochre'
                                        : 'bg-subtle border-warm-border'
                                )}
                            />
                        );
                    })}
                </div>
            </Panel>
        </div>
    );
};

export default HabitAnalytics;
