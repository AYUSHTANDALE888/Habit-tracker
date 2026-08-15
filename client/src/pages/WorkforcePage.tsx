import { useState } from 'react';
import {
    Activity,
    AlertCircle,
    CheckCircle2,
    Calendar,
    Sparkles,
    Trash2,
    Check,
    Flame,
    Trophy,
    Hourglass,
    Clock,
    TrendingUp,
    RefreshCw
} from 'lucide-react';
import {
    ResponsiveContainer,
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend
} from 'recharts';

interface HabitGoal {
    id: string;
    name: string;
    completed: number;
    target: number;
    schedule: string;
    streak: number;
}

interface ReminderAlert {
    id: string;
    type: 'critical' | 'warning' | 'info';
    message: string;
    time: string;
    habitId: string;
}

const initialHabitGoals: HabitGoal[] = [
    { id: '1', name: 'Cardio Training', completed: 2, target: 5, schedule: 'Goal: 5x a week • Active streak', streak: 4 },
    { id: '2', name: 'Daily Meditation', completed: 7, target: 7, schedule: 'Goal: 7x a week • Morning routine', streak: 15 },
    { id: '3', name: 'Book Reading', completed: 2, target: 4, schedule: 'Goal: 4x a week • Evening routine', streak: 0 },
    { id: '4', name: 'Coding Practice', completed: 5, target: 5, schedule: 'Goal: 5x a week • Career growth', streak: 12 },
    { id: '5', name: 'Screen-Free Sleep', completed: 6, target: 7, schedule: 'Goal: 7x a week • Sleep hygiene', streak: 8 },
];

const initialReminders: ReminderAlert[] = [
    { id: 'r1', type: 'critical', message: 'You are lagging behind on Cardio Training (-3 sessions to hit weekly goal).', time: '10m ago', habitId: '1' },
    { id: 'r2', type: 'warning', message: 'Book Reading streak at risk. 4 hours remaining to log today.', time: '30m ago', habitId: '3' },
    { id: 'r3', type: 'info', message: 'Meditation goal completed for the week! Keep the momentum.', time: '1h ago', habitId: '2' },
    { id: 'r4', type: 'warning', message: 'Screen-Free Sleep is 1 day away from an 8-day milestone.', time: '3h ago', habitId: '5' }
];

const consistencyTrendData = [
    { day: 'Mon', Target: 4, Logged: 3 },
    { day: 'Tue', Target: 4, Logged: 4 },
    { day: 'Wed', Target: 5, Logged: 5 },
    { day: 'Thu', Target: 5, Logged: 4 },
    { day: 'Fri', Target: 5, Logged: 5 },
    { day: 'Sat', Target: 3, Logged: 4 },
    { day: 'Sun', Target: 3, Logged: 3 },
];

const WorkforcePage = () => {
    const [habits, setHabits] = useState<HabitGoal[]>(initialHabitGoals);
    const [reminders, setReminders] = useState<ReminderAlert[]>(initialReminders);
    const [triggerStats, setTriggerStats] = useState(0);

    const logSession = (id: string) => {
        setHabits(prev =>
            prev.map(h => {
                if (h.id === id) {
                    const updated = { ...h, completed: h.completed + 1 };
                    // Resolve critical alerts dynamically
                    if (updated.completed >= updated.target) {
                        setReminders(rem => rem.filter(r => !(r.habitId === id && r.type === 'critical')));
                    }
                    return updated;
                }
                return h;
            })
        );
        setTriggerStats(v => v + 1);
    };

    const unlogSession = (id: string) => {
        setHabits(prev =>
            prev.map(h => {
                if (h.id === id && h.completed > 0) {
                    return { ...h, completed: h.completed - 1 };
                }
                return h;
            })
        );
        setTriggerStats(v => v + 1);
    };

    const dismissReminder = (id: string) => {
        setReminders(prev => prev.filter(r => r.id !== id));
    };

    const clearAllReminders = () => {
        setReminders([]);
    };

    const resetDashboard = () => {
        setHabits(initialHabitGoals);
        setReminders(initialReminders);
    };

    // Derived statistics
    const totalLogged = habits.reduce((acc, curr) => acc + curr.completed, 0);
    const totalTarget = habits.reduce((acc, curr) => acc + curr.target, 0);
    const targetProgress = Math.min(100, Math.round((totalLogged / totalTarget) * 100));
    const activeStreaksCount = habits.filter(h => h.streak > 0).length;
    const habitsBehind = habits.filter(h => h.completed < h.target).length;

    return (
        <div className="space-y-6 pb-12 animate-fade-in text-text-primary">
            {/* Title Section */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
                        <Activity className="h-7 w-7 text-primary animate-pulse" />
                        Habit Consistency & Goals Board
                    </h1>
                    <p className="text-text-secondary mt-1 text-sm">
                        Track weekly completion rates, maintain streaks, and resolve outstanding habits.
                    </p>
                </div>
                <button
                    onClick={resetDashboard}
                    className="flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2 text-xs font-semibold hover:bg-gray-50 dark:hover:bg-gray-800 transition-all shadow-sm hover:shadow"
                >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Reset Progress
                </button>
            </div>

            {/* Stats Overview */}
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {/* Stat 1 */}
                <div className="rounded-xl bg-surface p-6 shadow-sm border border-border border-l-4 border-l-primary hover:shadow-md transition-shadow">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Logged Sessions</span>
                        <Check className="h-4 w-4 text-primary" />
                    </div>
                    <div className="mt-2 flex items-baseline justify-between">
                        <span className="text-2xl font-extrabold text-text-primary">{totalLogged}</span>
                        <span className="text-xs text-text-secondary">/ {totalTarget} target</span>
                    </div>
                </div>

                {/* Stat 2 */}
                <div className="rounded-xl bg-surface p-6 shadow-sm border border-border border-l-4 border-l-success hover:shadow-md transition-shadow">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Weekly Progress</span>
                        <TrendingUp className="h-4 w-4 text-success" />
                    </div>
                    <div className="mt-2 flex items-baseline justify-between">
                        <span className="text-2xl font-extrabold text-success">{targetProgress}%</span>
                        <span className="text-xs text-text-secondary">Optimal: 85%+</span>
                    </div>
                </div>

                {/* Stat 3 */}
                <div className="rounded-xl bg-surface p-6 shadow-sm border border-border border-l-4 border-l-orange-500 hover:shadow-md transition-shadow">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Active Streaks</span>
                        <Flame className="h-4 w-4 text-orange-500" />
                    </div>
                    <div className="mt-2 flex items-baseline justify-between">
                        <span className="text-2xl font-extrabold text-orange-500">{activeStreaksCount}</span>
                        <span className="text-xs text-text-secondary">habits maintaining streaks</span>
                    </div>
                </div>

                {/* Stat 4 */}
                <div className="rounded-xl bg-surface p-6 shadow-sm border border-border border-l-4 border-l-warning hover:shadow-md transition-shadow">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Incomplete Habits</span>
                        <AlertCircle className="h-4 w-4 text-warning" />
                    </div>
                    <div className="mt-2 flex items-baseline justify-between">
                        <span className="text-2xl font-extrabold text-text-primary">{habitsBehind}</span>
                        <span className="text-xs text-text-secondary">habits left to complete</span>
                    </div>
                </div>
            </div>

            {/* Main Interactive Workspace Grid */}
            <div className="grid gap-6 lg:grid-cols-3">
                {/* Habits list & Demand chart column */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Habit completion sliders */}
                    <div className="rounded-xl bg-surface p-6 shadow-sm border border-border space-y-5">
                        <div className="flex items-center justify-between border-b border-border pb-3">
                            <div>
                                <h3 className="font-semibold text-text-primary text-base">Weekly Completion Tracker</h3>
                                <p className="text-xs text-text-secondary mt-0.5">Increment completed sessions to match your weekly target goals.</p>
                            </div>
                        </div>

                        <div className="space-y-5">
                            {habits.map((habit) => {
                                const diff = habit.completed - habit.target;
                                const isBehind = diff < 0;
                                const isMet = diff === 0;
                                const isExceeded = diff > 0;
                                const percentage = Math.min(100, Math.round((habit.completed / habit.target) * 100));

                                // Status configurations
                                let progressColor = 'bg-primary';
                                let textStatusColor = 'text-primary';
                                let badgeBg = 'bg-blue-500/10 text-primary border border-primary/20';
                                let statusMsg = 'On Track';

                                if (isBehind) {
                                    statusMsg = `${Math.abs(diff)} left`;
                                    if (percentage < 50) {
                                        progressColor = 'bg-error';
                                        textStatusColor = 'text-error';
                                        badgeBg = 'bg-error/10 text-error border border-error/20';
                                    } else {
                                        progressColor = 'bg-warning';
                                        textStatusColor = 'text-warning';
                                        badgeBg = 'bg-warning/10 text-warning border border-warning/20';
                                    }
                                } else if (isMet) {
                                    statusMsg = 'Goal Met';
                                    progressColor = 'bg-success';
                                    textStatusColor = 'text-success';
                                    badgeBg = 'bg-success/10 text-success border border-success/20';
                                } else if (isExceeded) {
                                    statusMsg = `+${diff} Exceeded`;
                                    progressColor = 'bg-violet-500';
                                    textStatusColor = 'text-violet-500';
                                    badgeBg = 'bg-violet-500/10 text-violet-500 border border-violet-500/20';
                                }

                                return (
                                    <div key={habit.id} className="p-4 rounded-xl bg-background/50 border border-border/80 hover:border-border transition-all space-y-3">
                                        <div className="flex items-center justify-between flex-wrap gap-2">
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <h4 className="font-semibold text-text-primary text-sm sm:text-base">{habit.name}</h4>
                                                    {habit.streak > 0 && (
                                                        <span className="flex items-center text-xs text-orange-500 font-bold gap-0.5 bg-orange-500/10 px-2 py-0.5 rounded-full border border-orange-500/20">
                                                            <Flame className="h-3 w-3 fill-orange-500" />
                                                            {habit.streak}d
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-text-secondary mt-0.5">{habit.schedule}</p>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <span className={`text-[10px] sm:text-xs px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${badgeBg}`}>
                                                    {statusMsg}
                                                </span>
                                                <span className="text-sm font-bold text-text-primary">
                                                    {habit.completed} / {habit.target}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-4">
                                            {/* Habit Progress Bar */}
                                            <div className="flex-1 h-2.5 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden relative">
                                                <div
                                                    className={`h-full rounded-full transition-all duration-500 ${progressColor} shadow-[0_0_8px_rgba(43,154,255,0.4)]`}
                                                    style={{ width: `${percentage}%` }}
                                                />
                                            </div>

                                            {/* Action modifiers */}
                                            <div className="flex items-center border border-border rounded-lg bg-surface overflow-hidden shadow-sm">
                                                <button
                                                    onClick={() => unlogSession(habit.id)}
                                                    className="px-3 py-1 text-text-secondary hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-text-primary text-sm font-bold border-r border-border transition-colors focus:outline-none"
                                                >
                                                    -
                                                </button>
                                                <button
                                                    onClick={() => logSession(habit.id)}
                                                    className="px-3 py-1 text-text-secondary hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-text-primary text-sm font-bold transition-colors focus:outline-none"
                                                >
                                                    +
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Weekly analytics chart */}
                    <div className="rounded-xl bg-surface p-6 shadow-sm border border-border">
                        <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
                            <div>
                                <h3 className="font-semibold text-text-primary text-base">Weekly Activity Cycles</h3>
                                <p className="text-xs text-text-secondary mt-0.5">Target habit volume (blue curve) vs. actual logged completions (green line).</p>
                            </div>
                        </div>

                        <div className="h-64 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={consistencyTrendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="colorTarget" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="var(--color-primary, #2B9AFF)" stopOpacity={0.15} />
                                            <stop offset="95%" stopColor="var(--color-primary, #2B9AFF)" stopOpacity={0} />
                                        </linearGradient>
                                        <linearGradient id="colorLogged" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#10B981" stopOpacity={0.1} />
                                            <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(150, 150, 150, 0.12)" />
                                    <XAxis dataKey="day" tickLine={false} tick={{ fill: 'var(--color-text-secondary)', fontSize: 11 }} />
                                    <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--color-text-secondary)', fontSize: 11 }} />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: 'var(--color-surface)',
                                            borderColor: 'var(--color-border)',
                                            borderRadius: '8px',
                                            color: 'var(--color-text-primary)'
                                        }}
                                    />
                                    <Legend wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
                                    <Area type="monotone" dataKey="Target" name="Habits Targeted" stroke="var(--color-primary, #2B9AFF)" strokeWidth={2} fillOpacity={1} fill="url(#colorTarget)" />
                                    <Area type="monotone" dataKey="Logged" name="Habits Completed" stroke="#10B981" strokeWidth={2} fillOpacity={1} fill="url(#colorLogged)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>

                {/* Reminders panel */}
                <div className="space-y-6">
                    <div className="rounded-xl bg-surface p-6 shadow-sm border border-border flex flex-col min-h-[500px]">
                        <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
                            <div>
                                <h3 className="font-semibold text-text-primary text-base">Alert & Reminder Queue</h3>
                                <p className="text-xs text-text-secondary mt-0.5">Critical streak alerts and goals needing attention.</p>
                            </div>
                            {reminders.length > 0 && (
                                <button
                                    onClick={clearAllReminders}
                                    className="flex items-center gap-1.5 text-xs font-semibold text-text-secondary hover:text-error border border-border px-2.5 py-1.5 rounded-lg bg-background hover:bg-red-50 dark:hover:bg-red-950/20 transition-all focus:outline-none"
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    Dismiss All
                                </button>
                            )}
                        </div>

                        <div className="flex-1 space-y-3 overflow-y-auto pr-1">
                            {reminders.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-20 text-center space-y-3">
                                    <CheckCircle2 className="h-10 w-10 text-success" />
                                    <div>
                                        <p className="font-bold text-text-primary text-sm">Perfect Schedule!</p>
                                        <p className="text-xs text-text-secondary mt-0.5">No alerts or lagging habit targets at this time.</p>
                                    </div>
                                </div>
                            ) : (
                                reminders.map((item) => {
                                    let borderTheme = 'border-l-4 border-l-blue-500';
                                    let iconColor = 'text-blue-500';

                                    if (item.type === 'critical') {
                                        borderTheme = 'border-l-4 border-l-error';
                                        iconColor = 'text-error';
                                    } else if (item.type === 'warning') {
                                        borderTheme = 'border-l-4 border-l-warning';
                                        iconColor = 'text-warning';
                                    }

                                    return (
                                        <div
                                            key={item.id}
                                            className={`flex items-start justify-between p-4 rounded-lg bg-background border border-border shadow-sm hover:shadow transition-all ${borderTheme}`}
                                        >
                                            <div className="space-y-1.5 flex-1 pr-3">
                                                <div className="flex items-center gap-1 text-[10px] text-text-secondary font-bold uppercase tracking-wider">
                                                    <Clock className="h-3 w-3" />
                                                    <span>{item.time}</span>
                                                </div>
                                                <p className="text-xs sm:text-sm font-semibold text-text-primary leading-relaxed">{item.message}</p>
                                                
                                                <div className="pt-2 flex gap-2">
                                                    <button
                                                        onClick={() => logSession(item.habitId)}
                                                        className="text-xs flex items-center gap-1 font-bold text-primary hover:underline hover:text-blue-600 transition-colors focus:outline-none"
                                                    >
                                                        <Sparkles className="h-3 w-3 text-orange-500 fill-orange-500 animate-pulse" />
                                                        Log Completed Session
                                                    </button>
                                                </div>
                                            </div>

                                            <button
                                                onClick={() => dismissReminder(item.id)}
                                                className="text-gray-400 hover:text-text-primary transition-colors p-1.5 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800"
                                                title="Dismiss Reminder"
                                            >
                                                <Check className="h-4 w-4" />
                                            </button>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default WorkforcePage;
