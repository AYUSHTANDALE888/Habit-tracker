import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import { MOTION_DURATION, MOTION_EASE } from '../../lib/motion';
import { Panel } from './Panel';

interface MetricCardProps {
    label: string;
    value: ReactNode;
    icon: LucideIcon;
    accent?: 'default' | 'teal' | 'mint';
    hint?: string;
    progressRatio?: number;
}

export const MetricCard = ({
    label,
    value,
    icon: Icon,
    accent = 'default',
    hint,
    progressRatio,
}: MetricCardProps) => {
    const clampedProgress =
        progressRatio === undefined ? undefined : Math.max(0, Math.min(1, progressRatio));

    return (
        <Panel surface="card" padding="md" className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
                <h2 className="font-sans text-xs font-medium text-muted tracking-wide">{label}</h2>
                <span
                    className={clsx(
                        'flex h-7 w-7 items-center justify-center rounded border',
                        accent === 'teal'
                            ? 'border-accent/30 bg-accent/10 text-accent-text'
                            : accent === 'mint'
                              ? 'border-accent/30 bg-mint-soft text-main'
                              : 'border-border-token bg-sidebar text-muted'
                    )}
                    aria-hidden="true"
                >
                    <Icon className="h-4 w-4 shrink-0" />
                </span>
            </div>
            <p
                className={clsx(
                    'font-mono text-2xl font-bold tracking-tight tabular-nums',
                    accent === 'teal' ? 'text-accent-text' : 'text-main'
                )}
            >
                {value}
            </p>
            {clampedProgress !== undefined && (
                <div
                    className="h-1.5 w-full rounded-full bg-mint-soft overflow-hidden mt-0.5"
                    aria-hidden="true"
                >
                    <motion.div
                        className="h-full origin-left bg-accent rounded-full"
                        initial={false}
                        animate={{ scaleX: clampedProgress }}
                        transition={{ duration: MOTION_DURATION.nav, ease: MOTION_EASE.inOutCalm }}
                    />
                </div>
            )}
            {hint && <p className="text-xs text-muted">{hint}</p>}
        </Panel>
    );
};
