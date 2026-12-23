import type { LucideIcon } from 'lucide-react';
import clsx from 'clsx';
import { Panel } from './Panel';

interface MetricCardProps {
    label: string;
    value: string | number;
    icon: LucideIcon;
    accent?: 'default' | 'ochre';
    hint?: string;
}

export const MetricCard = ({ label, value, icon: Icon, accent = 'default', hint }: MetricCardProps) => {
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
            {hint && <p className="text-xs text-muted">{hint}</p>}
        </Panel>
    );
};
