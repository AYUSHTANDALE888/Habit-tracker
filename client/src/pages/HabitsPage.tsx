import { useState, useEffect } from 'react';
import api from '../lib/api';
import type { Habit } from '../types';
import { Plus, Trash2, BarChart2, Sparkles, Loader2, Calendar } from 'lucide-react';
import CreateHabitModal from '../components/CreateHabitModal';
import { Link } from 'react-router-dom';

const presetSuggestions = [
    { name: 'Drink 2L Water', icon: '💧', color: '#3B82F6' },
    { name: 'Daily Meditation', icon: '🧘', color: '#8B5CF6' },
    { name: 'Read 20 mins', icon: '📚', color: '#F59E0B' },
    { name: 'Cardio Workout', icon: '🏃', color: '#10B981' },
    { name: 'Write Journal', icon: '✍️', color: '#F43F5E' },
];

const HabitsPage = () => {
    const [habits, setHabits] = useState<Habit[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [creatingPreset, setCreatingPreset] = useState(false);

    const fetchHabits = async () => {
        try {
            setLoading(true);
            const res = await api.get('/habits');
            setHabits(res.data);
        } catch (error) {
            console.error('Failed to fetch habits', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchHabits();
    }, []);

    const handleDelete = async (id: string) => {
        if (!window.confirm('Are you sure you want to delete this habit?')) return;
        try {
            await api.delete(`/habits/${id}`);
            localStorage.removeItem(`habitTarget_${id}`);
            fetchHabits();
        } catch (error) {
            console.error('Failed to delete habit', error);
        }
    };

    const handleCreatePreset = async (preset: typeof presetSuggestions[0]) => {
        try {
            setCreatingPreset(true);
            const res = await api.post('/habits', {
                name: preset.name,
                icon: preset.icon,
                color: preset.color
            });
            // Save default weekly target of 5
            localStorage.setItem(`habitTarget_${res.data.id}`, '5');
            fetchHabits();
        } catch (err) {
            console.error('Failed to create preset habit', err);
        } finally {
            setCreatingPreset(false);
        }
    };

    if (loading) {
        return (
            <div className="flex h-96 items-center justify-center">
                <Loader2 className="h-8 w-8 text-primary animate-spin" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-text-primary">Manage Habits</h1>
                    <p className="text-xs text-text-secondary mt-0.5">Register new consistency goals or view history metrics.</p>
                </div>
                <button
                    onClick={() => setIsModalOpen(true)}
                    className="flex items-center rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600 transition-colors shadow-sm"
                >
                    <Plus className="mr-2 h-4 w-4" />
                    Add Custom Habit
                </button>
            </div>

            {habits.length === 0 ? (
                <div className="space-y-8 py-8">
                    {/* Empty State suggestions menu */}
                    <div className="text-center py-12 bg-surface rounded-2xl border border-dashed border-border space-y-4 max-w-xl mx-auto">
                        <Sparkles className="h-10 w-10 text-amber-500 animate-pulse mx-auto" />
                        <div className="space-y-1">
                            <p className="font-bold text-text-primary text-base">Start Your Habit Journey</p>
                            <p className="text-xs text-text-secondary leading-relaxed max-w-md mx-auto">
                                You don't have any habits registered. Pick one of our popular target templates below to begin tracking instantly!
                            </p>
                        </div>

                        <div className="flex flex-wrap justify-center gap-2 pt-2 px-6">
                            {presetSuggestions.map((preset) => (
                                <button
                                    key={preset.name}
                                    onClick={() => handleCreatePreset(preset)}
                                    disabled={creatingPreset}
                                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-border bg-background hover:border-primary/50 transition-all text-xs font-semibold hover:bg-surface"
                                >
                                    <span>{preset.icon}</span>
                                    <span>{preset.name}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {habits.map((habit) => {
                        const savedTarget = localStorage.getItem(`habitTarget_${habit.id}`);
                        const target = savedTarget ? parseInt(savedTarget, 10) : 5;

                        return (
                            <div 
                                key={habit.id} 
                                style={{ borderTop: `4px solid ${habit.color || 'var(--color-primary)'}` }}
                                className="rounded-xl bg-surface p-6 shadow-sm border border-border hover:shadow-md transition-all relative group"
                            >
                                <div className="flex items-start justify-between">
                                    <div
                                        className="flex h-12 w-12 items-center justify-center rounded-xl bg-opacity-10 text-2xl"
                                        style={{ backgroundColor: `${habit.color}20`, color: habit.color }}
                                    >
                                        {habit.icon || '📝'}
                                    </div>
                                    <div className="flex gap-1">
                                        <Link 
                                            to={`/habits/${habit.id}`} 
                                            className="p-1.5 rounded-lg text-text-secondary hover:text-primary hover:bg-background transition-colors"
                                            title="View Analytics"
                                        >
                                            <BarChart2 className="h-4 w-4" />
                                        </Link>
                                        <button 
                                            onClick={() => handleDelete(habit.id)} 
                                            className="p-1.5 rounded-lg text-text-secondary hover:text-error hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors"
                                            title="Delete Habit"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </div>
                                
                                <h3 className="mt-4 text-base font-bold text-text-primary leading-tight">{habit.name}</h3>
                                <p className="text-[10px] text-text-secondary mt-1 font-semibold uppercase tracking-wider">
                                    Goal: {target}x completed per week
                                </p>
                                
                                <div className="mt-6 pt-4 border-t border-border flex items-center justify-between text-[10px] text-text-secondary">
                                    <div className="flex items-center gap-1">
                                        <Calendar className="h-3.5 w-3.5" />
                                        <span>Added {new Date(habit.createdAt).toLocaleDateString()}</span>
                                    </div>
                                    <div className={`px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                                        habit.isActive 
                                            ? 'bg-success/10 text-success border border-success/20' 
                                            : 'bg-gray-100 text-gray-800 dark:bg-gray-850 dark:text-gray-400'
                                    }`}>
                                        {habit.isActive ? 'Active' : 'Archived'}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <CreateHabitModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onHabitCreated={fetchHabits}
            />
        </div>
    );
};

export default HabitsPage;
