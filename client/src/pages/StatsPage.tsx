import { useState, useEffect } from 'react';
import api from '../lib/api';
import { Flame, Target, Trophy, TrendingUp, AlertCircle, Grid } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { format, parseISO, eachDayOfInterval, startOfYear, endOfYear } from 'date-fns';
import Analytics11 from '../components/Analytics11';

interface AnalyticsOverview {
    activeHabits: number;
    totalCompletions: number;
    focusScore: number;
    recentActivity: { date: string; count: number }[];
    heatmapData: Record<string, number>;
}

const StatsPage = () => {
    const [stats, setStats] = useState<AnalyticsOverview | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [timeRange, setTimeRange] = useState<'7' | '30'>('7');

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const res = await api.get('/analytics/overview');
                setStats(res.data);
            } catch (error) {
                console.error('Failed to fetch stats', error);
                setError('Failed to load statistics.');
            } finally {
                setLoading(false);
            }
        };
        fetchStats();
    }, []);

    const renderHeatmap = () => {
        if (!stats?.heatmapData) return null;

        const today = new Date();
        const yearStart = startOfYear(today);
        const yearEnd = endOfYear(today);
        const days = eachDayOfInterval({ start: yearStart, end: yearEnd });

        const getColor = (count: number) => {
            if (count === 0) return 'bg-gray-100 dark:bg-gray-800';
            if (count === 1) return 'bg-blue-200 dark:bg-blue-900/40';
            if (count === 2) return 'bg-blue-300 dark:bg-blue-800/60';
            if (count === 3) return 'bg-blue-400 dark:bg-blue-700/80';
            return 'bg-blue-500 dark:bg-blue-600';
        };

        return (
            <div className="flex flex-wrap gap-1">
                {days.map((day) => {
                    const dateStr = format(day, 'yyyy-MM-dd');
                    const count = stats.heatmapData[dateStr] || 0;
                    return (
                        <div
                            key={dateStr}
                            title={`${format(day, 'MMM d, yyyy')}: ${count} completions`}
                            className={`h-3 w-3 rounded-sm ${getColor(count)}`}
                        />
                    );
                })}
            </div>
        );
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
        );
    }

    if (error || !stats) {
        return (
            <div className="p-6 text-center text-red-500">
                <AlertCircle className="h-10 w-10 mx-auto mb-2 opacity-50" />
                <p>{error || 'No stats available.'}</p>
            </div>
        );
    }

    const chartData = timeRange === '7'
        ? stats.recentActivity.slice(-7)
        : stats.recentActivity;

    return (
        <div className="space-y-8">
            <h1 className="text-2xl font-bold text-text-primary">Analytics Dashboard</h1>

            {/* Key Metrics Grid */}
            <div className="grid gap-6 md:grid-cols-3">
                <div className="rounded-xl bg-surface p-6 shadow-sm border border-border border-l-4 border-l-blue-500 hover:shadow-md transition-shadow">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-blue-500">
                            <Target className="h-6 w-6" />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-text-secondary">Active Habits</p>
                            <h3 className="text-2xl font-bold text-text-primary">{stats.activeHabits}</h3>
                        </div>
                    </div>
                </div>

                <div className="rounded-xl bg-surface p-6 shadow-sm border border-border border-l-4 border-l-orange-500 hover:shadow-md transition-shadow">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg text-orange-500">
                            <Flame className="h-6 w-6" />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-text-secondary">Monthly Completions</p>
                            <h3 className="text-2xl font-bold text-text-primary">{stats.totalCompletions}</h3>
                        </div>
                    </div>
                </div>

                <div className="rounded-xl bg-surface p-6 shadow-sm border border-border border-l-4 border-l-green-500 hover:shadow-md transition-shadow">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg text-green-500">
                            <Trophy className="h-6 w-6" />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-text-secondary">Focus Score</p>
                            <h3 className="text-2xl font-bold text-text-primary">{stats.focusScore}%</h3>
                            <p className="text-xs text-text-secondary">Monthly Consistency</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Chart */}
            <div className="grid gap-8 lg:grid-cols-3">
                <div className="lg:col-span-2 rounded-xl bg-surface p-6 shadow-sm border border-border">
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <h2 className="text-lg font-semibold text-text-primary flex items-center gap-2">
                                <TrendingUp className="h-5 w-5 text-primary" />
                                Activity Trends
                            </h2>
                            <p className="text-sm text-text-secondary">Daily completions</p>
                        </div>
                        <div className="flex bg-background rounded-lg border border-border p-1">
                            <button
                                onClick={() => setTimeRange('7')}
                                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${timeRange === '7'
                                    ? 'bg-primary text-white shadow-sm'
                                    : 'text-text-secondary hover:text-text-primary hover:bg-surface'
                                    }`}
                            >
                                7 Days
                            </button>
                            <button
                                onClick={() => setTimeRange('30')}
                                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${timeRange === '30'
                                    ? 'bg-primary text-white shadow-sm'
                                    : 'text-text-secondary hover:text-text-primary hover:bg-surface'
                                    }`}
                            >
                                30 Days
                            </button>
                        </div>
                    </div>

                    <div className="h-80 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                                <XAxis
                                    dataKey="date"
                                    tickFormatter={(str) => format(parseISO(str), 'MMM d')}
                                    stroke="var(--color-text-secondary)"
                                    tick={{ fontSize: 12 }}
                                    tickMargin={10}
                                />
                                <YAxis
                                    stroke="var(--color-text-secondary)"
                                    tick={{ fontSize: 12 }}
                                    allowDecimals={false}
                                />
                                <Tooltip
                                    cursor={{ fill: 'var(--color-background)', opacity: 0.5 }}
                                    contentStyle={{
                                        backgroundColor: 'var(--color-surface)',
                                        borderColor: 'var(--color-border)',
                                        color: 'var(--color-text-primary)',
                                        borderRadius: '0.5rem'
                                    }}
                                    labelStyle={{ color: 'var(--color-text-secondary)' }}
                                    labelFormatter={(label) => format(parseISO(label), 'EEEE, MMMM do, yyyy')}
                                />
                                <Bar
                                    dataKey="count"
                                    fill="#3B82F6"
                                    radius={[4, 4, 0, 0]}
                                    maxBarSize={50}
                                />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="rounded-xl bg-surface p-6 shadow-sm border border-border">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-lg font-semibold text-text-primary flex items-center gap-2">
                            <Grid className="h-5 w-5 text-primary" />
                            Consistency
                        </h2>
                        <p className="text-xs text-text-secondary">Yearly Review</p>
                    </div>
                    <div className="overflow-x-auto pb-2">
                        {renderHeatmap()}
                    </div>
                    <div className="mt-4 flex items-center justify-end gap-2 text-xs text-text-secondary">
                        <span>Less</span>
                        <div className="flex gap-1">
                            <div className="h-3 w-3 rounded-sm bg-gray-100 dark:bg-gray-800"></div>
                            <div className="h-3 w-3 rounded-sm bg-blue-200 dark:bg-blue-900/40"></div>
                            <div className="h-3 w-3 rounded-sm bg-blue-300 dark:bg-blue-800/60"></div>
                            <div className="h-3 w-3 rounded-sm bg-blue-400 dark:bg-blue-700/80"></div>
                            <div className="h-3 w-3 rounded-sm bg-blue-500 dark:bg-blue-600"></div>
                        </div>
                        <span>More</span>
                    </div>
                </div>
            </div>

            {/* Cohort Retention Analysis (Analytics 11 Block) */}
            <Analytics11 />

            {/* Quote / Motivation */}
            <div className="rounded-xl bg-gradient-to-r from-blue-600 to-indigo-700 p-8 text-white shadow-lg">
                <div className="max-w-3xl mx-auto text-center">
                    <h2 className="text-2xl font-bold mb-3">"Quality is not an act, it is a habit."</h2>
                    <p className="text-blue-100 font-medium">— Aristotle</p>
                </div>
            </div>
        </div>
    );
};

export default StatsPage;
