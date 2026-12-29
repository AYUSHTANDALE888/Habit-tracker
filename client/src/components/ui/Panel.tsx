import type { HTMLAttributes, ReactNode } from 'react';
import clsx from 'clsx';

interface PanelProps extends HTMLAttributes<HTMLDivElement> {
    surface?: 'card' | 'subtle' | 'sidebar' | 'mint';
    padding?: 'none' | 'sm' | 'md' | 'lg';
    children: ReactNode;
}

const surfaceClasses = {
    card: 'bg-card',
    subtle: 'bg-subtle',
    sidebar: 'bg-sidebar',
    mint: 'bg-mint-soft',
};

const paddingClasses = {
    none: '',
    sm: 'p-4',
    md: 'p-5',
    lg: 'p-6',
};

export const Panel = ({
    surface = 'card',
    padding = 'md',
    className,
    children,
    ...props
}: PanelProps) => {
    return (
        <div
            className={clsx(
                'w-full min-w-0 rounded-md border-[1.5px] border-border-token',
                surfaceClasses[surface],
                paddingClasses[padding],
                className
            )}
            {...props}
        >
            {children}
        </div>
    );
};
