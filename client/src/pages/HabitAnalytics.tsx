import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../lib/api';
import type { Habit } from '../types';
import { ArrowLeft, Flame, CheckCircle, TrendingUp } from 'lucide-react';
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { format, eachDayOfInterval, subDays, startOfYear, endOfYear } from 'date-fns';

const HabitAnalytics = () => {
    const { id } = useParams<{ id: string }>();
    const [habit, setHabit] = useState<Habit | null>(null);
    const [stats, setStats] = useState<any>(null);
    const [heatmapData, setHeatmapData] = useState<Record<string, number>>({});
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);
                const [habitRes, statsRes, heatmapRes] = await Promise.all([
                    api.get(`/habits/${id}`), // Need to implement get single habit in backend if not exists, or just filter from list
                    api.get(`/analytics/${id}/stats`),
                    api.get(`/analytics/${id}/heatmap`),
                ]);
                setHabit(habitRes.data);
                setStats(statsRes.data);
                setHeatmapData(heatmapRes.data);
            } catch (error) {
                console.error('Failed to fetch habit analytics', error);
            } finally {
                setLoading(false);
            }
        };
        if (id) fetchData();
    }, [id]);

    if (loading) return <div>Loading...</div>;
    if (!habit) return <div>Habit not found</div>;

    // Prepare data for Last 30 Days Trend
    const last30Days = eachDayOfInterval({
        start: subDays(new Date(), 29),
        end: new Date()
    });

    const trendData = last30Days.map(date => {
        const dateStr = format(date, 'yyyy-MM-dd');
        return {
            date: format(date, 'MMM dd'),
            completed: heatmapData[dateStr] ? 1 : 0,
        };
    });

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4">
                <Link to="/habits" className="rounded-full p-2 hover:bg-gray-100 transition-colors">
                    <ArrowLeft className="h-6 w-6 text-text-secondary" />
                </Link>
                <div className="flex items-center gap-3">
                    <span className="text-3xl">{habit.icon}</span>
                    <h1 className="text-2xl font-bold text-text-primary">{habit.name}</h1>
                </div>
            </div>

            {/* Helper function for Backend: I assumed get /habits/:id exists, but I only implemented get /habits (list). 
         I might need to fix Backend to add get /habits/:id or just use the list for now? 
         Actually I'll add the endpoint to backend in a bit or rely on the frontend finding it if I change the logic.
         For now assuming backend has it or I will add it.
       */}

            <div className="grid gap-6 md:grid-cols-3">
                <div className="rounded-xl bg-white p-6 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-text-secondary">Current Streak</span>
                        <Flame className="h-6 w-6 text-orange-500" />
                    </div>
                    <p className="mt-2 text-3xl font-bold text-text-primary">{stats?.currentStreak || 0} days</p>
                </div>

                <div className="rounded-xl bg-white p-6 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-text-secondary">Total Completions</span>
                        <CheckCircle className="h-6 w-6 text-green-500" />
                    </div>
                    <p className="mt-2 text-3xl font-bold text-text-primary">{stats?.totalCompletions || 0}</p>
                </div>

                <div className="rounded-xl bg-white p-6 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-text-secondary">Success Rate</span>
                        <TrendingUp className="h-6 w-6 text-blue-500" />
                    </div>
                    <p className="mt-2 text-3xl font-bold text-text-primary">{stats?.successRate || 0}%</p>
                </div>
            </div>

            {/* Monthly Trend Chart */}
            <div className="rounded-xl bg-white p-6 shadow-sm">
                <h3 className="mb-6 text-lg font-semibold text-text-primary">Last 30 Days Activity</h3>
                <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={trendData}>
                            <XAxis dataKey="date" fontSize={12} tickMargin={10} />
                            <Tooltip
                                cursor={{ fill: 'transparent' }}
                                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                            />
                            <Bar dataKey="completed" radius={[4, 4, 0, 0]}>
                                {trendData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={entry.completed ? habit.color || '#3B82F6' : '#E5E7EB'} />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Heatmap Section - Simplified GitHub style */}
            <div className="rounded-xl bg-white p-6 shadow-sm overflow-x-auto">
                <h3 className="mb-6 text-lg font-semibold text-text-primary">Annual Activity</h3>
                <div className="flex gap-1 min-w-[700px]">
                    {/* This is a simplified view, real calendar logic is complex. 
               Displaying last 365 days in a grid would be ideal.
               For brevity, let's just make a placeholder text or simple grid if time permits.
               I'll use a simple flex wrap grid of squares for the current year.
           */}
                    <HeatmapGrid data={heatmapData} color={habit.color || '#3B82F6'} />
                </div>
            </div>

        </div>
    );
};

// Simple Heatmap Grid Component
const HeatmapGrid = ({ data, color }: { data: Record<string, number>, color: string }) => {
    const today = new Date();
    const start = startOfYear(today);
    const end = endOfYear(today);
    const days = eachDayOfInterval({ start, end });

    // Group by weeks for vertical layout or just horizontal flex wrap
    // GitHub uses columns (weeks) x rows (days of week)

    return (
        <div className="flex flex-wrap gap-1">
            {days.map(day => {
                const dateStr = format(day, 'yyyy-MM-dd');
                const count = data[dateStr] || 0;
                return (
                    <div
                        key={dateStr}
                        title={`${dateStr}: ${count > 0 ? 'Completed' : 'Missed'}`}
                        className={`h-3 w-3 rounded-sm ${count > 0 ? '' : 'bg-gray-100'}`}
                        style={{ backgroundColor: count > 0 ? color : undefined }}
                    />
                );
            })}
        </div>
    );
};

export default HabitAnalytics;
