import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import type { Habit } from '../types';
import { format } from 'date-fns';
import { Plus, Check } from 'lucide-react';
import { Link } from 'react-router-dom';

const Dashboard = () => {
    const { user } = useAuth();
    const [habits, setHabits] = useState<Habit[]>([]);
    const [completions, setCompletions] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({ completed: 0, total: 0 });

    const today = new Date();
    const dateStr = format(today, 'yyyy-MM-dd');

    const fetchData = async () => {
        try {
            setLoading(true);
            const [habitsRes, completionsRes] = await Promise.all([
                api.get('/habits'),
                api.get(`/completions?date=${dateStr}`)
            ]);

            setHabits(habitsRes.data);
            setCompletions(completionsRes.data);

            updateStats(habitsRes.data, completionsRes.data);
        } catch (error) {
            console.error('Failed to fetch dashboard data', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const updateStats = (currentHabits: Habit[], currentCompletions: string[]) => {
        const activeHabits = currentHabits.filter(h => h.isActive);
        setStats({
            total: activeHabits.length,
            completed: currentCompletions.length
        });
    };

    const toggleHabit = async (habitId: string) => {
        try {
            // Optimistic update
            const isCompleted = completions.includes(habitId);
            let newCompletions;

            if (isCompleted) {
                newCompletions = completions.filter(id => id !== habitId);
            } else {
                newCompletions = [...completions, habitId];
            }

            setCompletions(newCompletions);
            updateStats(habits, newCompletions);

            await api.post('/completions/toggle', { habitId, date: dateStr });
        } catch (error) {
            console.error('Failed to toggle habit', error);
            // Revert on error would go here
            fetchData();
        }
    };

    const getTimeGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Good morning';
        if (hour < 18) return 'Good afternoon';
        return 'Good evening';
    };

    const percentage = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

    // Confetti logic could go here when percentage === 100

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-text-primary">{getTimeGreeting()}, {user?.fullName?.split(' ')[0] || 'User'}!</h1>
                    <p className="text-text-secondary">{format(today, 'EEEE, MMMM do')}</p>
                </div>
                <Link to="/habits" className="flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-blue-600 transition-colors">
                    <Plus className="mr-2 h-4 w-4" />
                    Add Habit
                </Link>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
                {/* Progress Widget */}
                <div className="rounded-xl bg-surface p-6 shadow-sm border border-border">
                    <h3 className="text-sm font-medium text-text-secondary uppercase tracking-wider">Today's Progress</h3>
                    <div className="mt-4 flex flex-col items-center justify-center">
                        <div className="relative h-32 w-32">
                            <svg className="h-full w-full" viewBox="0 0 100 100">
                                <circle
                                    className="text-gray-200 dark:text-gray-700"
                                    strokeWidth="10"
                                    stroke="currentColor"
                                    fill="transparent"
                                    r="40"
                                    cx="50"
                                    cy="50"
                                />
                                <circle
                                    className="text-primary transition-all duration-500 ease-out"
                                    strokeWidth="10"
                                    strokeDasharray={251.2}
                                    strokeDashoffset={251.2 - (251.2 * percentage) / 100}
                                    strokeLinecap="round"
                                    stroke="currentColor"
                                    fill="transparent"
                                    r="40"
                                    cx="50"
                                    cy="50"
                                    transform="rotate(-90 50 50)"
                                />
                            </svg>
                            <div className="absolute top-0 left-0 flex h-full w-full items-center justify-center">
                                <span className="text-2xl font-bold text-text-primary">{percentage}%</span>
                            </div>
                        </div>
                        <p className="mt-4 text-center text-sm font-medium text-text-secondary">
                            {percentage === 100 ? 'Perfect day! 🎉' : 'Keep going!'}
                        </p>
                        {stats.total - stats.completed > 0 && (
                            <p className="text-center text-xs text-text-secondary mt-1">
                                {stats.total - stats.completed} habits left
                            </p>
                        )}
                    </div>
                </div>

                {/* Habit List */}
                <div className="md:col-span-2 rounded-xl bg-surface p-6 shadow-sm border border-border">
                    <h3 className="text-sm font-medium text-text-secondary uppercase tracking-wider mb-4">Habits</h3>
                    {loading ? (
                        <div className="space-y-4">
                            {[1, 2, 3].map(i => <div key={i} className="h-16 animate-pulse rounded-lg bg-gray-100 dark:bg-gray-800"></div>)}
                        </div>
                    ) : habits.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-10 text-center">
                            <p className="text-text-secondary mb-4">You haven't added any habits yet.</p>
                            <Link to="/habits" className="text-primary hover:underline">Get started by adding one!</Link>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {habits.filter(h => h.isActive).map(habit => {
                                const isCompleted = completions.includes(habit.id);
                                return (
                                    <div key={habit.id} className="flex items-center justify-between rounded-lg border border-border p-4 transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/50">
                                        <div className="flex items-center">
                                            <span className="text-2xl mr-4">{habit.icon || '📝'}</span>
                                            <span className={`font-medium ${isCompleted ? 'text-text-secondary line-through opacity-70' : 'text-text-primary'}`}>{habit.name}</span>
                                        </div>
                                        <button
                                            onClick={() => toggleHabit(habit.id)}
                                            className={`flex h-8 w-8 items-center justify-center rounded-full transition-all ${isCompleted
                                                ? 'bg-primary text-white'
                                                : 'border-2 border-gray-300 dark:border-gray-600 text-transparent hover:border-primary dark:hover:border-primary'
                                                }`}
                                        >
                                            <Check className="h-5 w-5" />
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
