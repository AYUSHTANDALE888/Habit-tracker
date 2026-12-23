import { useState, useEffect } from 'react';
import { Calendar, HelpCircle } from 'lucide-react';
import clsx from 'clsx';
import api, { extractApiError } from '../lib/api';
import type { CohortRetentionResponse, HabitCohort } from '../types';
import { Panel } from './ui/Panel';
import { ErrorBanner } from './ui/StateViews';

const Analytics11 = () => {
    const [interval, setInterval] = useState<'monthly' | 'weekly'>('monthly');
    const [viewMode, setViewMode] = useState<'percent' | 'count'>('percent');
    const [monthlyCohorts, setMonthlyCohorts] = useState<HabitCohort[]>([]);
    const [weeklyCohorts, setWeeklyCohorts] = useState<HabitCohort[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchCohortData = async () => {
            try {
                setLoading(true);
                setError('');
                const res = await api.get<CohortRetentionResponse>('/analytics/cohort-retention');
                setMonthlyCohorts(res.data.monthlyCohorts || []);
                setWeeklyCohorts(res.data.weeklyCohorts || []);
            } catch (err) {
                setError(extractApiError(err, 'Could not calculate habit adherence cohorts.'));
            } finally {
                setLoading(false);
            }
        };
        void fetchCohortData();
    }, []);

    const activeCohorts = interval === 'monthly' ? monthlyCohorts : weeklyCohorts;
    const maxPeriods = 8;

    const getCellClasses = (percent: number) => {
        if (percent >= 80) return 'bg-ochre text-white dark:text-ink-on-primary font-bold';
        if (percent >= 50) return 'bg-ochre/55 text-main font-semibold';
        if (percent > 0) return 'bg-ochre/20 text-main font-medium';
        return 'bg-subtle text-muted';
    };

    if (loading) {
        return (
            <Panel surface="card" padding="lg">
                <div className="h-32 rounded bg-sidebar animate-pulse" />
            </Panel>
        );
    }

    if (error) {
        return <ErrorBanner message={error} />;
    }

    return (
        <Panel surface="card" padding="lg" className="flex flex-col gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-warm-border pb-4">
                <div className="space-y-1">
                    <h2 className="font-display text-xl font-semibold text-main">Habit adherence cohorts</h2>
                    <p className="text-xs sm:text-sm text-muted">
                        Tracks how consistently habits started in the same period remain active in subsequent periods.
                    </p>
                </div>

                {activeCohorts.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                        <div
                            className="inline-flex rounded border-[1.5px] border-warm-border bg-sidebar p-1"
                            role="group"
                            aria-label="Cohort metric mode"
                        >
                            <button
                                type="button"
                                onClick={() => setViewMode('percent')}
                                className={clsx(
                                    'rounded-sm px-2.5 py-1 text-xs font-semibold cursor-pointer',
                                    viewMode === 'percent'
                                        ? 'border border-warm-border bg-card text-main'
                                        : 'text-muted hover:text-main'
                                )}
                            >
                                % Active
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('count')}
                                className={clsx(
                                    'rounded-sm px-2.5 py-1 text-xs font-semibold cursor-pointer',
                                    viewMode === 'count'
                                        ? 'border border-warm-border bg-card text-main'
                                        : 'text-muted hover:text-main'
                                )}
                            >
                                # Habits
                            </button>
                        </div>

                        <div
                            className="inline-flex rounded border-[1.5px] border-warm-border bg-sidebar p-1"
                            role="group"
                            aria-label="Cohort interval"
                        >
                            <button
                                type="button"
                                onClick={() => setInterval('monthly')}
                                className={clsx(
                                    'rounded-sm px-2.5 py-1 text-xs font-semibold cursor-pointer',
                                    interval === 'monthly'
                                        ? 'border border-warm-border bg-card text-main'
                                        : 'text-muted hover:text-main'
                                )}
                            >
                                Monthly
                            </button>
                            <button
                                type="button"
                                onClick={() => setInterval('weekly')}
                                className={clsx(
                                    'rounded-sm px-2.5 py-1 text-xs font-semibold cursor-pointer',
                                    interval === 'weekly'
                                        ? 'border border-warm-border bg-card text-main'
                                        : 'text-muted hover:text-main'
                                )}
                            >
                                Weekly
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {activeCohorts.length === 0 ? (
                <div className="py-10 text-center rounded border border-dashed border-warm-border bg-sidebar">
                    <p className="text-sm font-medium text-main">No cohort history yet</p>
                    <p className="text-xs text-muted mt-1">
                        Create habits and log completions over time to populate retention cohorts.
                    </p>
                </div>
            ) : (
                <>
                    <div className="relative overflow-x-auto rounded border-[1.5px] border-warm-border bg-page">
                        <table className="w-full border-collapse text-left text-sm">
                            <thead>
                                <tr className="bg-sidebar border-b-[1.5px] border-warm-border">
                                    <th className="sticky left-0 z-10 bg-sidebar px-4 py-3 text-xs font-semibold text-muted border-r border-warm-border min-w-[150px]">
                                        Starting period
                                    </th>
                                    <th className="px-4 py-3 text-xs font-semibold text-muted border-r border-warm-border min-w-[96px] text-right">
                                        Started
                                    </th>
                                    {Array.from({ length: maxPeriods }).map((_, idx) => (
                                        <th
                                            key={idx}
                                            className="px-3 py-3 font-mono text-xs text-muted text-center min-w-[72px]"
                                        >
                                            {idx === 0 ? 'P0' : `+${idx}`}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-warm-border">
                                {activeCohorts.map((row) => (
                                    <tr key={row.cohort}>
                                        <td className="sticky left-0 z-10 bg-card px-4 py-3 font-medium text-main border-r border-warm-border whitespace-nowrap">
                                            <span className="inline-flex items-center gap-1.5">
                                                <Calendar className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                                                <span>{row.cohort}</span>
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-right font-mono text-xs text-muted border-r border-warm-border tabular-nums whitespace-nowrap">
                                            {row.size} {row.size === 1 ? 'habit' : 'habits'}
                                        </td>
                                        {Array.from({ length: maxPeriods }).map((_, colIndex) => {
                                            const value = row.retention[colIndex];
                                            if (value === undefined) {
                                                return (
                                                    <td
                                                        key={colIndex}
                                                        className="px-3 py-3 text-center font-mono text-xs text-muted/40"
                                                    >
                                                        —
                                                    </td>
                                                );
                                            }

                                            const displayVal =
                                                viewMode === 'percent'
                                                    ? `${value}%`
                                                    : `${Math.round((row.size * value) / 100)}`;

                                            return (
                                                <td
                                                    key={colIndex}
                                                    className={clsx(
                                                        'px-3 py-3 text-center font-mono text-xs tabular-nums',
                                                        getCellClasses(value)
                                                    )}
                                                >
                                                    {displayVal}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 text-xs text-muted">
                        <p className="inline-flex items-center gap-1.5">
                            <HelpCircle className="h-3.5 w-3.5 text-ochre shrink-0" aria-hidden="true" />
                            <span>P0 is the period the habit was created; +1, +2… measure subsequent periods with at least one log.</span>
                        </p>
                    </div>
                </>
            )}
        </Panel>
    );
};

export default Analytics11;
