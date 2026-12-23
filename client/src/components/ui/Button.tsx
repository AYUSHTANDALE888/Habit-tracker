import { forwardRef } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import clsx from 'clsx';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: ButtonVariant;
    size?: ButtonSize;
    loading?: boolean;
    children: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
    primary:
        'border-[1.5px] border-b-[3px] border-ink bg-ink text-on-ink hover:bg-ink-hover active:translate-y-[1px] active:border-b-[1.5px]',
    secondary:
        'border-[1.5px] border-b-[3px] border-warm-border bg-sidebar text-main hover:border-ink active:translate-y-[1px] active:border-b-[1.5px]',
    danger:
        'border-[1.5px] border-b-[3px] border-danger bg-danger-bg text-danger-text hover:opacity-95 active:translate-y-[1px] active:border-b-[1.5px]',
    ghost:
        'border-[1.5px] border-transparent bg-transparent text-muted hover:bg-subtle hover:text-main',
};

const sizeClasses: Record<ButtonSize, string> = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    ({ variant = 'primary', size = 'md', loading = false, disabled, className, children, type = 'button', ...props }, ref) => {
        const isDisabled = disabled || loading;

        return (
            <button
                ref={ref}
                type={type}
                disabled={isDisabled}
                className={clsx(
                    'inline-flex items-center justify-center gap-2 rounded font-semibold transition-all duration-100 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ochre focus-visible:ring-offset-2 focus-visible:ring-offset-page disabled:opacity-50 disabled:pointer-events-none cursor-pointer',
                    variantClasses[variant],
                    sizeClasses[size],
                    className
                )}
                {...props}
            >
                {children}
            </button>
        );
    }
);

Button.displayName = 'Button';
