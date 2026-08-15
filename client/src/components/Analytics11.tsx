import { useState } from 'react';
import { Calendar, HelpCircle, Flame, CheckCircle, BarChart3 } from 'lucide-react';

interface HabitCohort {
    cohort: string; // The month/week when the habits were started
    size: number;   // Number of habits started in this cohort
    retention: number[]; // Percentage of habits kept active in subsequent weeks
}

const monthlyHabitCohorts: HabitCohort[] = [
    { cohort: 'Jan 2026 Cohort', size: 10, retention: [100, 90, 80, 80, 70, 70, 60, 60] },
    { cohort: 'Feb 2026 Cohort', size: 12, retention: [100, 83, 75, 58, 50, 42, 33, 25] },
    { cohort: 'Mar 2026 Cohort', size: 8,  retention: [100, 100, 88, 88, 75, 63, 63] },
    { cohort: 'Apr 2026 Cohort', size: 15, retention: [100, 80, 67, 60, 47, 40] },
    { cohort: 'May 2026 Cohort', size: 11, retention: [100, 91, 82, 73, 73] },
    { cohort: 'Jun 2026 Cohort', size: 14, retention: [100, 86, 71, 64] },
    { cohort: 'Jul 2026 Cohort', size: 9,  retention: [100, 89, 78] },
    { cohort: 'Aug 2026 Cohort', size: 16, retention: [100, 94] },
];

const weeklyHabitCohorts: HabitCohort[] = [
    { cohort: 'Week 28 Start', size: 6, retention: [100, 100, 83, 83, 67, 67, 50, 50] },
    { cohort: 'Week 29 Start', size: 5, retention: [100, 80, 80, 60, 60, 40, 40, 40] },
    { cohort: 'Week 30 Start', size: 8, retention: [100, 100, 88, 88, 75, 75, 63] },
    { cohort: 'Week 31 Start', size: 4, retention: [100, 75, 75, 50, 50, 50] },
    { cohort: 'Week 32 Start', size: 7, retention: [100, 86, 86, 71, 71] },
    { cohort: 'Week 33 Start', size: 9, retention: [100, 89, 78, 67] },
    { cohort: 'Week 34 Start', size: 6, retention: [100, 83, 67] },
    { cohort: 'Week 35 Start', size: 8, retention: [100, 100] },
];

const Analytics11 = () => {
    const [interval, setInterval] = useState<'monthly' | 'weekly'>('monthly');
    const [viewMode, setViewMode] = useState<'percent' | 'count'>('percent');
    const [hoveredCell, setHoveredCell] = useState<{ rowIndex: number; colIndex: number } | null>(null);

    const activeCohorts = interval === 'monthly' ? monthlyCohortsData() : weeklyCohortsData();
    const maxPeriods = 8; // Columns 0 to 7

    function monthlyCohortsData() {
        return monthlyHabitCohorts;
    }

    function weeklyCohortsData() {
        return weeklyHabitCohorts;
    }

    // Dynamic background color shading based on percentage
    const getShadingStyle = (percent: number, rowIndex: number, colIndex: number) => {
        const isHovered = hoveredCell && hoveredCell.rowIndex === rowIndex && hoveredCell.colIndex === colIndex;
        
        // Dynamic green-blue emerald tone for positive habit streak
        let hue = '16, 185, 129'; // success green (#10B981)
        if (percent < 60) {
            hue = '59, 130, 246'; // blue (#3B82F6)
        }
        
        const alpha = Math.max(0.06, (percent / 100) * 0.85);
        const backgroundColor = `rgba(${hue}, ${alpha})`;
        
        return {
            backgroundColor,
            outline: isHovered ? '2px solid var(--color-primary)' : 'none',
            outlineOffset: '-2px',
        };
    };

    // Text color logic for readability
    const getTextColorClass = (percent: number) => {
        if (percent > 70) return 'text-white font-bold';
        if (percent > 45) return 'text-text-primary font-medium';
        return 'text-text-secondary';
    };

    return (
        <div className="rounded-xl bg-surface p-6 shadow-sm border border-border space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
                <div className="space-y-1">
                    <h2 className="text-lg font-semibold text-text-primary flex items-center gap-2">
                        <BarChart3 className="h-5 w-5 text-success" />
                        Habit Adherence Cohort Matrix
                    </h2>
                    <p className="text-xs text-text-secondary">
                        Observe habit retention decay. See the percentage of habits still active weeks after initiation.
                    </p>
                </div>
                
                {/* Control Toggles */}
                <div className="flex flex-wrap items-center gap-3">
                    {/* View Modes */}
                    <div className="flex bg-background rounded-lg border border-border p-0.5 scale-90">
                        <button
                            onClick={() => setViewMode('percent')}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                                viewMode === 'percent'
                                    ? 'bg-surface text-primary shadow-sm border border-border/50'
                                    : 'text-text-secondary hover:text-text-primary'
                            }`}
                        >
                            % Adherence
                        </button>
                        <button
                            onClick={() => setViewMode('count')}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                                viewMode === 'count'
                                    ? 'bg-surface text-primary shadow-sm border border-border/50'
                                    : 'text-text-secondary hover:text-text-primary'
                            }`}
                        >
                            # Habits Active
                        </button>
                    </div>

                    {/* Intervals */}
                    <div className="flex bg-background rounded-lg border border-border p-0.5 scale-90">
                        <button
                            onClick={() => setInterval('monthly')}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                                interval === 'monthly'
                                    ? 'bg-surface text-primary shadow-sm border border-border/50'
                                    : 'text-text-secondary hover:text-text-primary'
                            }`}
                        >
                            Monthly Cohorts
                        </button>
                        <button
                            onClick={() => setInterval('weekly')}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                                interval === 'weekly'
                                    ? 'bg-surface text-primary shadow-sm border border-border/50'
                                    : 'text-text-secondary hover:text-text-primary'
                            }`}
                        >
                            Weekly Cohorts
                        </button>
                    </div>
                </div>
            </div>

            {/* Matrix Board */}
            <div className="relative overflow-x-auto rounded-xl border border-border bg-background max-w-full shadow-inner">
                <table className="w-full border-collapse text-left text-sm">
                    <thead>
                        <tr className="bg-surface border-b border-border">
                            {/* Pinned Headers */}
                            <th className="sticky left-0 z-20 bg-surface px-4 py-3.5 font-semibold text-text-primary border-r border-border min-w-[140px]">
                                Starting Period
                            </th>
                            <th className="sticky left-[140px] z-20 bg-surface px-4 py-3.5 font-semibold text-text-primary border-r border-border min-w-[100px] text-right">
                                Habits Started
                            </th>
                            {/* Time Intervals */}
                            {Array.from({ length: maxPeriods }).map((_, idx) => (
                                <th key={idx} className="px-4 py-3.5 font-semibold text-text-secondary text-center min-w-[85px]">
                                    {idx === 0 ? 'Start' : `Week ${idx}`}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {activeCohorts.map((row, rowIndex) => {
                            return (
                                <tr 
                                    key={row.cohort} 
                                    className="border-b border-border/50 hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors"
                                >
                                    {/* Pinned Period */}
                                    <td className="sticky left-0 z-10 bg-surface px-4 py-3.5 font-medium text-text-primary border-r border-border flex items-center gap-1.5 shadow-sm">
                                        <Calendar className="h-3.5 w-3.5 text-text-secondary" />
                                        {row.cohort}
                                    </td>
                                    {/* Pinned Size */}
                                    <td className="sticky left-[140px] z-10 bg-surface px-4 py-3.5 text-right font-medium text-text-secondary border-r border-border shadow-sm">
                                        {row.size} {row.size === 1 ? 'habit' : 'habits'}
                                    </td>
                                    {/* Dynamic cells */}
                                    {Array.from({ length: maxPeriods }).map((_, colIndex) => {
                                        const value = row.retention[colIndex];
                                        const exists = value !== undefined;
                                        
                                        if (!exists) {
                                            return (
                                                <td key={colIndex} className="px-4 py-3.5 bg-gray-50/20 dark:bg-gray-900/10 text-center text-text-secondary opacity-15">
                                                    -
                                                </td>
                                            );
                                        }

                                        const displayVal = viewMode === 'percent'
                                            ? `${value}%`
                                            : `${Math.round((row.size * value) / 100)}`;

                                        return (
                                            <td
                                                key={colIndex}
                                                style={getShadingStyle(value, rowIndex, colIndex)}
                                                onMouseEnter={() => setHoveredCell({ rowIndex, colIndex })}
                                                onMouseLeave={() => setHoveredCell(null)}
                                                className={`px-4 py-3.5 text-center text-xs transition-all duration-150 cursor-pointer ${getTextColorClass(value)}`}
                                            >
                                                {displayVal}
                                            </td>
                                        );
                                    })}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Explanation & Legend */}
            <div className="flex flex-col md:flex-row justify-between gap-4 p-5 rounded-xl bg-background border border-border text-xs text-text-secondary">
                <div className="space-y-1">
                    <p className="font-semibold text-text-primary flex items-center gap-1.5">
                        <HelpCircle className="h-3.5 w-3.5 text-success" />
                        Understanding Habit Retention Cohorts
                    </p>
                    <p className="leading-relaxed max-w-3xl">
                        This matrix groups your habits by the week/month they were created. Each cell shows the adherence rate (percentage of habits kept active) over time. Green cells represent successful streak maintenance, while blue cells represent moderate consistency. Fading indicates habits that were neglected or dropped.
                    </p>
                </div>
                
                {/* Visual Scale bar */}
                <div className="flex items-center gap-2 self-end sm:self-center">
                    <span className="text-[10px] font-semibold text-text-secondary">Dropped</span>
                    <div className="flex h-3.5 w-32 rounded-md overflow-hidden border border-border">
                        <div className="flex-1 bg-blue-500/10"></div>
                        <div className="flex-1 bg-blue-500/40"></div>
                        <div className="flex-1 bg-success/40"></div>
                        <div className="flex-1 bg-success/80 animate-pulse"></div>
                    </div>
                    <span className="text-[10px] font-semibold text-success">Active (85%+)</span>
                </div>
            </div>
        </div>
    );
};

export default Analytics11;
