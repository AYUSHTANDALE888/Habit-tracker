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
    accent?: 'default' | 'ochre';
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
                <Icon
                    className={clsx('h-[18px] w-[18px] shrink-0', accent === 'ochre' ? 'text-ochre' : 'text-muted')}
                    aria-hidden="true"
                />
            </div>
            <p
                className={clsx(
                    'font-mono text-2xl font-bold tracking-tight tabular-nums',
                    accent === 'ochre' ? 'text-ochre' : 'text-main'
                )}
            >
                {value}
            </p>
            {clampedProgress !== undefined && (
                <div
                    className="h-1 w-full rounded-full bg-subtle overflow-hidden mt-0.5"
                    aria-hidden="true"
                >
                    <motion.div
                        className="h-full origin-left bg-ochre rounded-full"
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
