import { useState } from 'react';
import { Calendar, Eye, HelpCircle, Users, Download, RefreshCw } from 'lucide-react';

interface CohortData {
    cohort: string;
    size: number;
    retention: number[]; // Index maps to Month/Week 0, 1, 2, ...
}

const monthlyCohorts: CohortData[] = [
    { cohort: 'Jan 2026', size: 1250, retention: [100, 84, 72, 65, 59, 53, 48, 44] },
    { cohort: 'Feb 2026', size: 1100, retention: [100, 81, 68, 61, 54, 49, 43, 40] },
    { cohort: 'Mar 2026', size: 1420, retention: [100, 88, 79, 72, 66, 60, 55] },
    { cohort: 'Apr 2026', size: 950, retention: [100, 78, 63, 54, 48, 42] },
    { cohort: 'May 2026', size: 1300, retention: [100, 85, 74, 67, 60] },
    { cohort: 'Jun 2026', size: 1150, retention: [100, 82, 70, 62] },
    { cohort: 'Jul 2026', size: 1500, retention: [100, 89, 77] },
    { cohort: 'Aug 2026', size: 1620, retention: [100, 91] },
];

const weeklyCohorts: CohortData[] = [
    { cohort: 'Week 28', size: 320, retention: [100, 92, 85, 79, 74, 70, 67, 65] },
    { cohort: 'Week 29', size: 290, retention: [100, 88, 81, 74, 69, 65, 62, 59] },
    { cohort: 'Week 30', size: 350, retention: [100, 95, 89, 84, 79, 75, 72] },
    { cohort: 'Week 31', size: 410, retention: [100, 90, 82, 76, 70, 66] },
    { cohort: 'Week 32', size: 380, retention: [100, 93, 86, 80, 75] },
    { cohort: 'Week 33', size: 450, retention: [100, 91, 83, 77] },
    { cohort: 'Week 34', size: 420, retention: [100, 87, 79] },
    { cohort: 'Week 35', size: 480, retention: [100, 94] },
];

const Analytics11 = () => {
    const [interval, setInterval] = useState<'monthly' | 'weekly'>('monthly');
    const [viewMode, setViewMode] = useState<'percent' | 'count'>('percent');
    const [hoveredCell, setHoveredCell] = useState<{ rowIndex: number; colIndex: number } | null>(null);

    const activeCohorts = interval === 'monthly' ? monthlyCohorts : weeklyCohorts;
    const maxPeriods = 8; // Number of periods shown (Month/Week 0 to 7)

    // Calculate background opacity based on retention percentage
    const getShadingStyle = (percent: number, rowIndex: number, colIndex: number) => {
        const isHovered = hoveredCell && hoveredCell.rowIndex === rowIndex && hoveredCell.colIndex === colIndex;
        
        // Base color theme: Primary Blue (#2B9AFF)
        // Shading intensity matches the retention value (0-100%)
        const alpha = Math.max(0.04, (percent / 100) * 0.75);
        const backgroundColor = `rgba(43, 154, 255, ${alpha})`;
        
        return {
            backgroundColor,
            outline: isHovered ? '2px solid var(--color-primary)' : 'none',
            outlineOffset: '-2px',
        };
    };

    // Calculate text color class based on cell shading density
    const getTextColorClass = (percent: number) => {
        if (percent > 65) return 'text-white font-bold';
        if (percent > 45) return 'text-text-primary font-medium';
        return 'text-text-secondary';
    };

    return (
        <div className="rounded-xl bg-surface p-6 shadow-sm border border-border space-y-6">
            {/* Header section */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
                <div>
                    <h2 className="text-lg font-semibold text-text-primary flex items-center gap-2">
                        <Users className="h-5 w-5 text-primary" />
                        Cohort Retention Analysis
                    </h2>
                    <p className="text-xs text-text-secondary mt-0.5">
                        Track long-term user consistency and habit retention over custom intervals.
                    </p>
                </div>
                
                {/* Control Toggles */}
                <div className="flex flex-wrap items-center gap-3">
                    {/* View mode toggle (percent vs count) */}
                    <div className="flex bg-background rounded-lg border border-border p-0.5 scale-90">
                        <button
                            onClick={() => setViewMode('percent')}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                                viewMode === 'percent'
                                    ? 'bg-surface text-primary shadow-sm border border-border/50'
                                    : 'text-text-secondary hover:text-text-primary'
                            }`}
                        >
                            % Percent
                        </button>
                        <button
                            onClick={() => setViewMode('count')}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                                viewMode === 'count'
                                    ? 'bg-surface text-primary shadow-sm border border-border/50'
                                    : 'text-text-secondary hover:text-text-primary'
                            }`}
                        >
                            # Count
                        </button>
                    </div>

                    {/* Interval Toggle (monthly vs weekly) */}
                    <div className="flex bg-background rounded-lg border border-border p-0.5 scale-90">
                        <button
                            onClick={() => setInterval('monthly')}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                                interval === 'monthly'
                                    ? 'bg-surface text-primary shadow-sm border border-border/50'
                                    : 'text-text-secondary hover:text-text-primary'
                            }`}
                        >
                            Monthly
                        </button>
                        <button
                            onClick={() => setInterval('weekly')}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                                interval === 'weekly'
                                    ? 'bg-surface text-primary shadow-sm border border-border/50'
                                    : 'text-text-secondary hover:text-text-primary'
                            }`}
                        >
                            Weekly
                        </button>
                    </div>
                </div>
            </div>

            {/* Retention Matrix Table Container */}
            <div className="relative overflow-x-auto rounded-lg border border-border bg-background max-w-full">
                <table className="w-full border-collapse text-left text-sm">
                    <thead>
                        <tr className="bg-surface border-b border-border">
                            {/* Pinned Headers */}
                            <th className="sticky left-0 z-20 bg-surface px-4 py-3 font-semibold text-text-primary border-r border-border min-w-[120px]">
                                Cohort
                            </th>
                            <th className="sticky left-[120px] z-20 bg-surface px-4 py-3 font-semibold text-text-primary border-r border-border min-w-[90px] text-right">
                                Size
                            </th>
                            {/* Scrollable headers */}
                            {Array.from({ length: maxPeriods }).map((_, idx) => (
                                <th key={idx} className="px-4 py-3 font-semibold text-text-secondary text-center min-w-[80px]">
                                    {interval === 'monthly' ? `Month ${idx}` : `Week ${idx}`}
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
                                    {/* Pinned Cells */}
                                    <td className="sticky left-0 z-10 bg-surface px-4 py-3.5 font-medium text-text-primary border-r border-border flex items-center gap-1.5">
                                        <Calendar className="h-3.5 w-3.5 text-text-secondary" />
                                        {row.cohort}
                                    </td>
                                    <td className="sticky left-[120px] z-10 bg-surface px-4 py-3.5 text-right font-medium text-text-secondary border-r border-border">
                                        {row.size.toLocaleString()}
                                    </td>
                                    {/* Value-driven retention cells */}
                                    {Array.from({ length: maxPeriods }).map((_, colIndex) => {
                                        const value = row.retention[colIndex];
                                        const exists = value !== undefined;
                                        
                                        if (!exists) {
                                            return (
                                                <td key={colIndex} className="px-4 py-3.5 bg-gray-50/20 dark:bg-gray-900/10 text-center text-text-secondary opacity-20">
                                                    -
                                                </td>
                                            );
                                        }

                                        // Render percentage or user count
                                        const displayVal = viewMode === 'percent'
                                            ? `${value}%`
                                            : Math.round((row.size * value) / 100).toLocaleString();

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

            {/* Explanatory Legend / Description */}
            <div className="flex flex-col md:flex-row justify-between gap-4 p-4 rounded-lg bg-background border border-border text-xs text-text-secondary">
                <div className="space-y-1">
                    <p className="font-semibold text-text-primary flex items-center gap-1">
                        <HelpCircle className="h-3.5 w-3.5 text-primary" />
                        Understanding Retention Shading
                    </p>
                    <p className="leading-relaxed max-w-2xl">
                        Values represent active retention from signup cohort (Month 0 / Week 0). Darker blue cells indicate higher habit consistency, whereas fading cells represent natural churn. Optimal target values should remain above 50% by Month 3.
                    </p>
                </div>
                
                {/* Visual Scale bar */}
                <div className="flex items-center gap-2 self-end sm:self-center">
                    <span>Low</span>
                    <div className="flex h-3 w-28 rounded-md overflow-hidden border border-border">
                        <div className="flex-1 bg-primary/10"></div>
                        <div className="flex-1 bg-primary/30"></div>
                        <div className="flex-1 bg-primary/50"></div>
                        <div className="flex-1 bg-primary/75"></div>
                    </div>
                    <span>High (80%+)</span>
                </div>
            </div>
        </div>
    );
};

export default Analytics11;
