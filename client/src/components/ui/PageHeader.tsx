import type { ReactNode } from 'react';

interface PageHeaderProps {
    eyebrow: string;
    title: string;
    subtitle?: string;
    actions?: ReactNode;
}

export const PageHeader = ({ eyebrow, title, subtitle, actions }: PageHeaderProps) => {
    return (
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex flex-col gap-1.5 min-w-0">
                <span className="font-mono text-[11px] font-medium text-muted uppercase tracking-[0.12em]">
                    {eyebrow}
                </span>
                <h1 className="font-display text-[28px] leading-[34px] sm:text-[36px] sm:leading-[42px] font-bold tracking-[-0.02em] text-main">
                    {title}
                </h1>
                {subtitle && <p className="text-sm text-secondary mt-0.5">{subtitle}</p>}
            </div>
            {actions && <div className="shrink-0 self-start sm:self-auto">{actions}</div>}
        </header>
    );
};
