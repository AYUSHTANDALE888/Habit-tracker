import { useState } from 'react';
import { X } from 'lucide-react';
import api from '../lib/api';

interface CreateHabitModalProps {
    isOpen: boolean;
    onClose: () => void;
    onHabitCreated: () => void;
}

const COLORS = [
    '#EF4444', // Red
    '#F59E0B', // Orange
    '#10B981', // Green
    '#3B82F6', // Blue
    '#6366F1', // Indigo
    '#8B5CF6', // Violet
    '#EC4899', // Pink
];

const ICONS = ['🧘', '💧', '📚', '🏋️', '🍎', '💤', '💻', '🎨', '🧹', '💰'];

const CreateHabitModal = ({ isOpen, onClose, onHabitCreated }: CreateHabitModalProps) => {
    const [name, setName] = useState('');
    const [icon, setIcon] = useState(ICONS[0]);
    const [color, setColor] = useState(COLORS[3]);
    const [loading, setLoading] = useState(false);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            await api.post('/habits', { name, icon, color });
            onHabitCreated();
            onClose();
            setName('');
            setIcon(ICONS[0]);
            setColor(COLORS[3]);
        } catch (error) {
            console.error('Failed to create habit', error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-xl bg-surface p-6 shadow-xl border border-border">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-bold text-text-primary">Create New Habit</h2>
                    <button onClick={onClose} className="text-text-secondary hover:text-text-primary transition-colors">
                        <X className="h-6 w-6" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div>
                        <label className="block text-sm font-medium text-text-primary mb-1">Habit Name</label>
                        <input
                            type="text"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g., Read 30 minutes"
                            className="block w-full rounded-md border border-gray-300 dark:border-gray-700 bg-input text-text-primary px-3 py-2 shadow-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary sm:text-sm placeholder-gray-400 dark:placeholder-gray-500"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-text-primary mb-2">Select Icon</label>
                        <div className="flex flex-wrap gap-2">
                            {ICONS.map((i) => (
                                <button
                                    key={i}
                                    type="button"
                                    onClick={() => setIcon(i)}
                                    className={`flex h-10 w-10 items-center justify-center rounded-lg text-xl border transition-colors ${icon === i ? 'border-primary bg-blue-50 dark:bg-blue-900/20' : 'border-border hover:bg-gray-50 dark:hover:bg-gray-800'}`}
                                >
                                    {i}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-text-primary mb-2">Select Color</label>
                        <div className="flex flex-wrap gap-2">
                            {COLORS.map((c) => (
                                <button
                                    key={c}
                                    type="button"
                                    onClick={() => setColor(c)}
                                    className={`h-8 w-8 rounded-full border-2 transition-transform hover:scale-110 ${color === c ? 'border-gray-900 dark:border-white' : 'border-transparent'}`}
                                    style={{ backgroundColor: c }}
                                />
                            ))}
                        </div>
                    </div>

                    <div className="flex justify-end gap-3 pt-4">
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent px-4 py-2 text-sm font-medium text-text-secondary hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-blue-600 disabled:opacity-50 transition-colors"
                        >
                            {loading ? 'Creating...' : 'Create Habit'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default CreateHabitModal;
