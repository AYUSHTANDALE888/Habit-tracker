import { useState, useEffect } from 'react';
import api from '../lib/api';
import type { Habit } from '../types';
import { Plus, Trash2, BarChart2 } from 'lucide-react';
import CreateHabitModal from '../components/CreateHabitModal';
import { Link } from 'react-router-dom';

const HabitsPage = () => {
    const [habits, setHabits] = useState<Habit[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);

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
            fetchHabits();
        } catch (error) {
            console.error('Failed to delete habit', error);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-text-primary">Manage Habits</h1>
                <button
                    onClick={() => setIsModalOpen(true)}
                    className="flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-blue-600"
                >
                    <Plus className="mr-2 h-4 w-4" />
                    Add Habit
                </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {habits.map((habit) => (
                    <div key={habit.id} className="rounded-xl bg-surface p-6 shadow-sm border border-border hover:border-gray-300 dark:hover:border-gray-600 transition-colors">
                        <div className="flex items-start justify-between">
                            <div
                                className="flex h-12 w-12 items-center justify-center rounded-xl bg-opacity-10 text-2xl"
                                style={{ backgroundColor: `${habit.color}20`, color: habit.color }}
                            >
                                {habit.icon || '📝'}
                            </div>
                            <div className="flex gap-2">
                                <Link to={`/habits/${habit.id}`} className="text-gray-400 hover:text-primary transition-colors">
                                    <BarChart2 className="h-5 w-5" />
                                </Link>
                                {/* Edit button placeholder - reusing create modal for edit would be ideal but skipped for brevity */}
                                <button onClick={() => handleDelete(habit.id)} className="text-gray-400 hover:text-red-500 transition-colors">
                                    <Trash2 className="h-5 w-5" />
                                </button>
                            </div>
                        </div>
                        <h3 className="mt-4 text-lg font-semibold text-text-primary">{habit.name}</h3>
                        <div className="mt-4 flex items-center justify-between">
                            <div className="text-xs text-text-secondary">
                                Created {new Date(habit.createdAt).toLocaleDateString()}
                            </div>
                            <div className={`px-2 py-1 rounded text-xs font-medium ${habit.isActive ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400'}`}>
                                {habit.isActive ? 'Active' : 'Archived'}
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {habits.length === 0 && !loading && (
                <div className="text-center py-20 bg-surface rounded-xl border border-dashed border-border">
                    <p className="text-text-secondary">No habits found. Create one to get started!</p>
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
