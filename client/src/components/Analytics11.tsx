import { useState, useEffect, useCallback } from 'react';
import { LayoutGroup, motion } from 'framer-motion';
import { Calendar, HelpCircle } from 'lucide-react';
import clsx from 'clsx';
import api, { extractApiError } from '../lib/api';
import { getClientTzOffsetParam } from '../lib/dates';
import { NAV_PILL_TRANSITION } from '../lib/motion';
import { getCachedValue, setCachedValue } from '../lib/queryCache';
import { useTodayString } from '../lib/useToday';
import type { CohortRetentionResponse } from '../types';
import { Panel } from './ui/Panel';
import { ErrorBanner } from './ui/StateViews';

const Analytics11 = () => {
    const todayStr = useTodayString();
    const cacheKey = `cohort:${todayStr}`;
    const cached = getCachedValue<CohortRetentionResponse>(cacheKey);

    const [interval, setInterval] = useState<'monthly' | 'weekly'>('monthly');
    const [viewMode, setViewMode] = useState<'percent' | 'count'>('percent');
    const [cohortData, setCohortData] = useState<CohortRetentionResponse | null>(() => cached ?? null);
    const [loading, setLoading] = useState(() => !cached);
    const [error, setError] = useState('');

    const fetchCohortData = useCallback(async () => {
        const key = `cohort:${todayStr}`;
        const hasCache = Boolean(getCachedValue<CohortRetentionResponse>(key));
        try {
            if (!hasCache) {
                setLoading(true);
            }
            setError('');
            const tzOffset = getClientTzOffsetParam();
            const res = await api.get<CohortRetentionResponse>(
                `/analytics/cohort-retention?today=${todayStr}&tzOffset=${tzOffset}`
            );
            setCohortData(res.data);
            setCachedValue(key, res.data);
        } catch (err) {
            setError(extractApiError(err, 'Could not calculate habit adherence cohorts.'));
        } finally {
            setLoading(false);
        }
    }, [todayStr]);

    useEffect(() => {
        void fetchCohortData();
    }, [fetchCohortData]);

    const monthlyCohorts = cohortData?.monthlyCohorts ?? [];
    const weeklyCohorts = cohortData?.weeklyCohorts ?? [];
    const activeCohorts = interval === 'monthly' ? monthlyCohorts : weeklyCohorts;
    const maxPeriods = 8;

    const getCellClasses = (percent: number) => {
        if (percent >= 80) return 'bg-mint-surface text-on-mint font-bold';
        if (percent >= 50) return 'bg-accent text-on-accent font-semibold';
        if (percent > 0) return 'bg-accent/25 text-main font-medium';
        return 'bg-subtle text-muted';
    };

    if (loading) {
        return (
            <Panel surface="card" padding="lg">
                <div className="h-32 rounded bg-subtle opacity-75" />
            </Panel>
        );
    }

    if (error) {
        return <ErrorBanner message={error} onRetry={fetchCohortData} />;
    }

    return (
        <Panel surface="card" padding="lg" className="flex flex-col gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-token pb-4">
                <div className="space-y-1">
                    <h2 className="font-display text-xl font-semibold text-main">Habit adherence cohorts</h2>
                    <p className="text-xs sm:text-sm text-secondary">
                        Tracks how consistently habits started in the same period remain active in subsequent periods.
                    </p>
                </div>

                {activeCohorts.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <LayoutGroup id="cohort-metric-mode">
                            <div
                                className="inline-flex rounded border-[1.5px] border-border-token bg-subtle p-1"
                                role="group"
                                aria-label="Cohort metric mode"
                            >
                                {(['percent', 'count'] as const).map((mode) => {
                                    const selected = viewMode === mode;
                                    return (
                                        <button
                                            key={mode}
                                            type="button"
                                            onClick={() => setViewMode(mode)}
                                            className={clsx(
                                                'relative whitespace-nowrap rounded-sm px-2.5 py-1 text-xs font-semibold transition-colors duration-150 cursor-pointer',
                                                selected ? 'text-on-accent' : 'text-secondary hover:text-main'
                                            )}
                                        >
                                            {selected && (
                                                <motion.span
                                                    layoutId="cohort-mode-pill"
                                                    transition={NAV_PILL_TRANSITION}
                                                    className="absolute inset-0 rounded-sm bg-accent"
                                                    aria-hidden="true"
                                                />
                                            )}
                                            <span className="relative z-10">
                                                {mode === 'percent' ? '% Active' : '# Habits'}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </LayoutGroup>

                        <LayoutGroup id="cohort-interval">
                            <div
                                className="inline-flex rounded border-[1.5px] border-border-token bg-subtle p-1"
                                role="group"
                                aria-label="Cohort interval"
                            >
                                {(['monthly', 'weekly'] as const).map((item) => {
                                    const selected = interval === item;
                                    return (
                                        <button
                                            key={item}
                                            type="button"
                                            onClick={() => setInterval(item)}
                                            className={clsx(
                                                'relative whitespace-nowrap rounded-sm px-2.5 py-1 text-xs font-semibold transition-colors duration-150 cursor-pointer',
                                                selected ? 'text-on-accent' : 'text-secondary hover:text-main'
                                            )}
                                        >
                                            {selected && (
                                                <motion.span
                                                    layoutId="cohort-interval-pill"
                                                    transition={NAV_PILL_TRANSITION}
                                                    className="absolute inset-0 rounded-sm bg-accent"
                                                    aria-hidden="true"
                                                />
                                            )}
                                            <span className="relative z-10">
                                                {item === 'monthly' ? 'Monthly' : 'Weekly'}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </LayoutGroup>
                    </div>
                )}
            </div>

            {activeCohorts.length === 0 ? (
                <div className="py-10 text-center rounded border border-dashed border-border-token bg-subtle">
                    <p className="text-sm font-medium text-main">No cohort history yet</p>
                    <p className="text-xs text-secondary mt-1">
                        Create habits and log completions over time to populate retention cohorts.
                    </p>
                </div>
            ) : (
                <>
                    <div className="relative w-full min-w-0 overflow-x-auto rounded border-[1.5px] border-border-token bg-page">
                        <table className="w-full border-collapse text-left text-sm">
                            <thead>
                                <tr className="bg-subtle border-b-[1.5px] border-border-token">
                                    <th className="sticky left-0 z-10 bg-subtle px-4 py-3 text-xs font-semibold text-main border-r border-border-token min-w-[150px]">
                                        Starting period
                                    </th>
                                    <th className="px-4 py-3 text-xs font-semibold text-main border-r border-border-token min-w-[96px] text-right">
                                        Started
                                    </th>
                                    {Array.from({ length: maxPeriods }).map((_, idx) => (
                                        <th
                                            key={idx}
                                            className="px-3 py-3 font-mono text-xs text-secondary text-center min-w-[72px]"
                                        >
                                            {idx === 0 ? 'P0' : `+${idx}`}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border-token">
                                {activeCohorts.map((row) => (
                                    <tr key={row.cohort}>
                                        <td className="sticky left-0 z-10 bg-card px-4 py-3 font-medium text-main border-r border-border-token whitespace-nowrap">
                                            <span className="inline-flex items-center gap-1.5">
                                                <Calendar className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                                                <span>{row.cohort}</span>
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-right font-mono text-xs text-muted border-r border-border-token tabular-nums whitespace-nowrap">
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
                                                        'px-3 py-3 text-center font-mono text-xs tabular-nums transition-colors duration-150',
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
                            <HelpCircle className="h-3.5 w-3.5 text-secondary shrink-0" aria-hidden="true" />
                            <span>
                                P0 is the period the habit was created; +1, +2… measure subsequent periods with at least one log.
                            </span>
                        </p>
                    </div>
                </>
            )}
        </Panel>
    );
};

export default Analytics11;
