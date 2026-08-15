import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import type { Habit } from '../types';
import { format, subDays, startOfDay } from 'date-fns';
import { Plus, Check, Flame, Trophy, Sparkles, Loader2, Calendar } from 'lucide-react';
import { Link } from 'react-router-dom';

const presetSuggestions = [
    { name: 'Drink 2L Water', icon: '💧', color: '#3B82F6' },
    { name: 'Daily Meditation', icon: '🧘', color: '#8B5CF6' },
    { name: 'Read 20 mins', icon: '📚', color: '#F59E0B' },
    { name: 'Cardio Workout', icon: '🏃', color: '#10B981' },
    { name: 'Write Journal', icon: '✍️', color: '#F43F5E' },
];

const presetColors = [
    { name: 'Blue', value: '#3B82F6' },
    { name: 'Emerald', value: '#10B981' },
    { name: 'Violet', value: '#8B5CF6' },
    { name: 'Amber', value: '#F59E0B' },
    { name: 'Rose', value: '#F43F5E' },
];

const Dashboard = () => {
    const { user } = useAuth();
    const [habits, setHabits] = useState<Habit[]>([]);
    const [completions, setCompletions] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({ completed: 0, total: 0 });
    const [activeStreakCount, setActiveStreakCount] = useState(0);

    // Onboarding Wizard State
    const [onboardingStep, setOnboardingStep] = useState(1); // 1, 2, 3, 4 (Success)
    const [onbName, setOnbName] = useState('');
    const [onbTarget, setOnbTarget] = useState(5);
    const [onbColor, setOnbColor] = useState('#3B82F6');
    const [onbIcon, setOnbIcon] = useState('📝');
    const [onboardingSaving, setOnboardingSaving] = useState(false);

    // Celebration Overlay State
    const [showCelebration, setShowCelebration] = useState(false);

    const today = new Date();
    const dateStr = format(today, 'yyyy-MM-dd');

    const fetchData = async () => {
        try {
            const [habitsRes, completionsRes] = await Promise.all([
                api.get('/habits'),
                api.get(`/completions?date=${dateStr}`)
            ]);

            const dbHabits: Habit[] = habitsRes.data;
            const todayCompletions: string[] = completionsRes.data;

            setHabits(dbHabits);
            setCompletions(todayCompletions);
            updateStats(dbHabits, todayCompletions);

            // Compute streaks
            let streaks = 0;
            dbHabits.forEach(h => {
                const completedToday = todayCompletions.includes(h.id);
                if (completedToday) {
                    streaks++;
                }
            });
            setActiveStreakCount(streaks);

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
            const isCompleted = completions.includes(habitId);
            let newCompletions: string[];

            if (isCompleted) {
                newCompletions = completions.filter(id => id !== habitId);
            } else {
                newCompletions = [...completions, habitId];
            }

            setCompletions(newCompletions);
            updateStats(habits, newCompletions);

            // Micro-Celebration Logic: if completing the last habit, show celebration modal
            const activeCount = habits.filter(h => h.isActive).length;
            if (newCompletions.length === activeCount && !isCompleted && activeCount > 0) {
                setShowCelebration(true);
            }

            await api.post('/completions/toggle', { habitId, date: dateStr });
            fetchData();
        } catch (error) {
            console.error('Failed to toggle habit', error);
            fetchData();
        }
    };

    const startOnboardingHabit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!onbName.trim()) return;

        try {
            setOnboardingSaving(true);
            const res = await api.post('/habits', {
                name: onbName.trim(),
                color: onbColor,
                icon: onbIcon
            });

            // Save weekly target to localStorage
            localStorage.setItem(`habitTarget_${res.data.id}`, onbTarget.toString());
            
            // Onboarding completed successfully!
            setOnboardingStep(4);
            setTimeout(() => {
                fetchData();
            }, 2500);

        } catch (error) {
            console.error('Onboarding failed to save habit', error);
        } finally {
            setOnboardingSaving(false);
        }
    };

    const selectSuggestion = (s: typeof presetSuggestions[0]) => {
        setOnbName(s.name);
        setOnbIcon(s.icon);
        setOnbColor(s.color);
        setOnboardingStep(2);
    };

    const getTimeGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Good morning';
        if (hour < 18) return 'Good afternoon';
        return 'Good evening';
    };

    const percentage = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

    if (loading) {
        return (
            <div className="flex h-96 items-center justify-center">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-10 w-10 text-primary animate-spin" />
                    <p className="text-text-secondary text-sm">Syncing your progress...</p>
                </div>
            </div>
        );
    }

    // Render Onboarding Setup Wizard if user has 0 habits
    if (habits.length === 0) {
        return (
            <div className="max-w-2xl mx-auto py-8">
                <div className="rounded-2xl bg-surface p-8 shadow-xl border border-border space-y-6 relative overflow-hidden">
                    <div className="text-center space-y-2 border-b border-border pb-6">
                        <Sparkles className="h-10 w-10 text-amber-500 animate-bounce mx-auto" />
                        <h2 className="text-2xl font-extrabold text-text-primary">Welcome to HabitFlow, {user?.fullName?.split(' ')[0] || 'User'}!</h2>
                        <p className="text-sm text-text-secondary">Let's build a healthier, more consistent version of you. Start with your first habit.</p>
                    </div>

                    {onboardingStep < 4 && (
                        <div className="flex justify-center gap-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
                            <span className={onboardingStep >= 1 ? "text-primary border-b-2 border-primary pb-1" : ""}>1. Habit Name</span>
                            <span className={onboardingStep >= 2 ? "text-primary border-b-2 border-primary pb-1" : ""}>2. Target Goal</span>
                            <span className={onboardingStep >= 3 ? "text-primary border-b-2 border-primary pb-1" : ""}>3. Style Theme</span>
                        </div>
                    )}

                    {onboardingStep === 1 && (
                        <div className="space-y-6 animate-slide-down">
                            <div className="space-y-2">
                                <label className="block text-sm font-semibold text-text-primary">What habit do you want to track?</label>
                                <input
                                    type="text"
                                    value={onbName}
                                    onChange={(e) => setOnbName(e.target.value)}
                                    placeholder="Enter habit name (e.g. Read Books)"
                                    className="w-full rounded-xl border border-border bg-background px-4 py-3 text-base focus:border-primary focus:outline-none"
                                />
                            </div>

                            <div className="space-y-3">
                                <span className="text-xs font-bold text-text-secondary uppercase tracking-wide">Or choose a recommendation:</span>
                                <div className="flex flex-wrap gap-2.5">
                                    {presetSuggestions.map((s) => (
                                        <button
                                            key={s.name}
                                            onClick={() => selectSuggestion(s)}
                                            className="flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-border/80 bg-background/50 hover:bg-surface hover:border-primary/50 transition-all text-sm font-medium"
                                        >
                                            <span>{s.icon}</span>
                                            <span>{s.name}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="flex justify-end pt-4 border-t border-border">
                                <button
                                    onClick={() => setOnboardingStep(2)}
                                    disabled={!onbName.trim()}
                                    className="px-6 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-blue-600 transition-colors disabled:opacity-50"
                                >
                                    Continue
                                </button>
                            </div>
                        </div>
                    )}

                    {onboardingStep === 2 && (
                        <div className="space-y-6 animate-slide-down">
                            <div className="space-y-4 text-center">
                                <Calendar className="h-10 w-10 text-primary mx-auto opacity-70" />
                                <div className="space-y-2">
                                    <label className="block text-lg font-bold text-text-primary">Set your weekly consistency target</label>
                                    <p className="text-xs text-text-secondary">How many times a week do you want to log completions?</p>
                                </div>
                                <div className="flex items-center justify-center gap-4 py-4">
                                    <button
                                        onClick={() => setOnbTarget(t => Math.max(1, t - 1))}
                                        className="h-11 w-11 rounded-full border border-border hover:bg-background text-lg font-bold transition-all focus:outline-none"
                                    >
                                        -
                                    </button>
                                    <span className="text-3xl font-extrabold text-text-primary">{onbTarget} <span className="text-sm font-medium text-text-secondary">times / week</span></span>
                                    <button
                                        onClick={() => setOnbTarget(t => Math.min(7, t + 1))}
                                        className="h-11 w-11 rounded-full border border-border hover:bg-background text-lg font-bold transition-all focus:outline-none"
                                    >
                                        +
                                    </button>
                                </div>
                            </div>

                            <div className="flex justify-between pt-4 border-t border-border">
                                <button
                                    onClick={() => setOnboardingStep(1)}
                                    className="px-5 py-2.5 rounded-xl border border-border hover:bg-background text-xs font-semibold"
                                >
                                    Back
                                </button>
                                <button
                                    onClick={() => setOnboardingStep(3)}
                                    className="px-6 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-blue-600"
                                >
                                    Continue
                                </button>
                            </div>
                        </div>
                    )}

                    {onboardingStep === 3 && (
                        <form onSubmit={startOnboardingHabit} className="space-y-6 animate-slide-down">
                            <div className="space-y-4">
                                <label className="block text-sm font-semibold text-text-primary text-center">Give your habit a color theme</label>
                                <div className="flex justify-center gap-3 py-2">
                                    {presetColors.map((color) => (
                                        <button
                                            key={color.value}
                                            type="button"
                                            onClick={() => setNewColor(color.value)}
                                            className={`h-10 w-10 rounded-full border-2 transition-all ${
                                                onbColor === color.value ? 'scale-110 border-text-primary' : 'border-transparent'
                                            }`}
                                            style={{ backgroundColor: color.value }}
                                        />
                                    ))}
                                </div>

                                <div className="p-4 rounded-xl bg-background border border-border text-center space-y-1.5 max-w-sm mx-auto">
                                    <span className="text-2xl">{onbIcon}</span>
                                    <h4 className="font-bold text-text-primary text-sm">{onbName}</h4>
                                    <p className="text-[10px] uppercase font-bold text-text-secondary tracking-wider" style={{ color: onbColor }}>
                                        {onbTarget}x weekly goal
                                    </p>
                                </div>
                            </div>

                            <div className="flex justify-between pt-4 border-t border-border">
                                <button
                                    type="button"
                                    onClick={() => setOnboardingStep(2)}
                                    className="px-5 py-2.5 rounded-xl border border-border hover:bg-background text-xs font-semibold"
                                >
                                    Back
                                </button>
                                <button
                                    type="submit"
                                    disabled={onboardingSaving}
                                    className="flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-blue-600 disabled:opacity-50"
                                >
                                    {onboardingSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                    Start Tracking! 🎉
                                </button>
                            </div>
                        </form>
                    )}

                    {onboardingStep === 4 && (
                        <div className="text-center py-10 space-y-4 animate-scale-up">
                            <Trophy className="h-16 w-16 text-amber-500 fill-amber-500/10 animate-pulse mx-auto" />
                            <div className="space-y-2">
                                <h3 className="text-xl font-bold text-text-primary">You are all set, {user?.fullName?.split(' ')[0]}! 🎉</h3>
                                <p className="text-sm text-text-secondary max-w-sm mx-auto leading-relaxed">
                                    Your first habit has been logged to the database. We are loading your personal consistency board...
                                </p>
                            </div>
                            <div className="flex justify-center pt-4">
                                <Loader2 className="h-6 w-6 text-primary animate-spin" />
                            </div>
                        </div>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 pb-12 relative">
            {showCelebration && (
                <div 
                    onClick={() => setShowCelebration(false)}
                    className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer animate-fade-in"
                >
                    <div className="relative max-w-sm w-full rounded-2xl bg-surface border border-border p-8 text-center space-y-4 animate-scale-up shadow-2xl">
                        <Trophy className="h-16 w-16 text-amber-500 fill-amber-500/20 mx-auto animate-bounce" />
                        <div className="space-y-2">
                            <h3 className="text-xl font-extrabold text-text-primary">Perfect Day Achieved! 🎉</h3>
                            <p className="text-xs text-text-secondary leading-relaxed">
                                Exceptional consistency! You have completed 100% of your habits today. Keep the momentum going to build a lasting streak.
                            </p>
                        </div>
                        <button
                            onClick={() => setShowCelebration(false)}
                            className="w-full py-2 bg-primary text-white text-xs font-semibold rounded-lg hover:bg-blue-600 transition-colors focus:outline-none"
                        >
                            Awesome!
                        </button>
                    </div>
                </div>
            )}

            {activeStreakCount > 0 && (
                <div className="rounded-xl bg-gradient-to-r from-orange-500/10 to-amber-500/10 border border-orange-500/20 p-4 flex items-center justify-between shadow-sm animate-pulse">
                    <div className="flex items-center gap-3">
                        <Flame className="h-6 w-6 text-orange-500 fill-orange-500" />
                        <div>
                            <p className="font-semibold text-text-primary text-sm">You are on fire today, {user?.fullName?.split(' ')[0]}!</p>
                            <p className="text-xs text-text-secondary">Maintaining active streaks on {activeStreakCount} {activeStreakCount === 1 ? 'habit' : 'habits'}. Keep it rolling!</p>
                        </div>
                    </div>
                    <Link to="/board" className="text-xs font-bold text-orange-500 hover:underline">View Habit Board →</Link>
                </div>
            )}

            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-text-primary">{getTimeGreeting()}, {user?.fullName?.split(' ')[0] || 'User'}!</h1>
                    <p className="text-text-secondary mt-0.5 text-sm">{format(today, 'EEEE, MMMM do')}</p>
                </div>
                <Link to="/board" className="flex items-center rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600 transition-colors shadow-sm">
                    <Plus className="mr-2 h-4 w-4" />
                    Manage Habits
                </Link>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
                <div className="rounded-xl bg-surface p-6 shadow-sm border border-border flex flex-col justify-between">
                    <div className="border-b border-border/50 pb-2">
                        <h3 className="text-xs font-bold text-text-secondary uppercase tracking-wider">Today's Progress</h3>
                    </div>
                    <div className="mt-4 flex flex-col items-center justify-center">
                        <div className="relative h-36 w-36">
                            <svg className="h-full w-full" viewBox="0 0 100 100">
                                <circle
                                    className="text-gray-100 dark:text-gray-800"
                                    strokeWidth="10"
                                    stroke="currentColor"
                                    fill="transparent"
                                    r="40"
                                    cx="50"
                                    cy="50"
                                />
                                <circle
                                    className="text-primary transition-all duration-700 ease-out"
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
                            <div className="absolute top-0 left-0 flex h-full w-full flex-col items-center justify-center">
                                <span className="text-3xl font-extrabold text-text-primary">{percentage}%</span>
                                <span className="text-[10px] font-bold text-text-secondary uppercase tracking-wider">Done</span>
                            </div>
                        </div>
                        <p className="mt-4 text-center text-sm font-bold text-text-secondary">
                            {percentage === 100 ? (
                                <span className="text-success flex items-center gap-1">
                                    <Trophy className="h-4 w-4 text-amber-500 fill-amber-500 animate-bounce" />
                                    Perfect day! 🎉
                                </span>
                            ) : (
                                'Keep pushing goals!'
                            )}
                        </p>
                        {stats.total - stats.completed > 0 && (
                            <p className="text-center text-xs text-text-secondary mt-1">
                                {stats.total - stats.completed} habits left today
                            </p>
                        )}
                    </div>
                </div>

                <div className="md:col-span-2 rounded-xl bg-surface p-6 shadow-sm border border-border">
                    <div className="border-b border-border/50 pb-3 mb-4 flex items-center justify-between">
                        <h3 className="text-xs font-bold text-text-secondary uppercase tracking-wider">Today's Habits Checklist</h3>
                        <span className="text-xs font-semibold text-text-secondary">
                            {stats.completed} of {stats.total} completed
                        </span>
                    </div>

                    <div className="space-y-3">
                        {habits.filter(h => h.isActive).map(habit => {
                            const isCompleted = completions.includes(habit.id);
                            const savedTarget = localStorage.getItem(`habitTarget_${habit.id}`);
                            const target = savedTarget ? parseInt(savedTarget, 10) : 5;

                            return (
                                <div 
                                    key={habit.id} 
                                    style={{ borderLeft: `4px solid ${habit.color || 'var(--color-primary)'}` }}
                                    className="flex items-center justify-between rounded-lg border border-border p-4 transition-colors bg-background/30 hover:bg-background/80"
                                >
                                    <div className="flex items-center">
                                        <span className="text-2xl mr-4">{habit.icon || '📝'}</span>
                                        <div>
                                            <span className={`font-semibold text-sm sm:text-base ${isCompleted ? 'text-text-secondary line-through opacity-60' : 'text-text-primary'}`}>
                                                {habit.name}
                                            </span>
                                            <p className="text-[10px] text-text-secondary mt-0.5 uppercase tracking-wide">
                                                Goal: {target}x a week
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => toggleHabit(habit.id)}
                                        className={`flex h-9 w-9 items-center justify-center rounded-full transition-all border-2 ${
                                            isCompleted
                                                ? 'bg-success text-white border-success shadow-sm shadow-success/30'
                                                : 'border-border text-transparent hover:border-primary'
                                        }`}
                                    >
                                        <Check className="h-5 w-5" />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
