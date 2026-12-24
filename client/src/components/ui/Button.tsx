import { forwardRef } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import clsx from 'clsx';

export type ButtonVariant = 'primary' | 'secondary' | 'charcoal' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: ButtonVariant;
    size?: ButtonSize;
    loading?: boolean;
    children: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
    primary:
        'border-[1.5px] border-b-[3px] border-accent bg-accent text-on-accent hover:bg-accent-hover hover:border-accent-hover active:translate-y-[1px] active:border-b-[1.5px]',
    secondary:
        'border-[1.5px] border-b-[3px] border-border-token bg-subtle text-main hover:border-accent/70 hover:bg-elevated active:translate-y-[1px] active:border-b-[1.5px]',
    charcoal:
        'border-[1.5px] border-b-[3px] border-dark-action bg-dark-action text-on-dark-action hover:opacity-90 active:translate-y-[1px] active:border-b-[1.5px]',
    danger:
        'border-[1.5px] border-b-[3px] border-danger bg-danger-bg text-danger-text hover:opacity-95 active:translate-y-[1px] active:border-b-[1.5px]',
    ghost:
        'border-[1.5px] border-transparent bg-transparent text-secondary hover:bg-subtle hover:text-main active:translate-y-[1px]',
};

const sizeClasses: Record<ButtonSize, string> = {
    sm: 'px-3 py-1.5 text-xs min-h-[34px]',
    md: 'px-4 py-2 text-sm min-h-[40px]',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    ({ variant = 'primary', size = 'md', loading = false, disabled, className, children, type = 'button', ...props }, ref) => {
        const isDisabled = disabled || loading;

        return (
            <button
                ref={ref}
                type={type}
                disabled={isDisabled}
                aria-busy={loading || undefined}
                className={clsx(
                    'inline-flex items-center justify-center gap-2 rounded font-semibold whitespace-nowrap transition-[background-color,border-color,color,transform,opacity] duration-150 ease-out active:duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page disabled:opacity-50 disabled:pointer-events-none disabled:active:translate-y-0 cursor-pointer',
                    variantClasses[variant],
                    sizeClasses[size],
                    className
                )}
                {...props}
            >
                {loading && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />}
                {children}
            </button>
        );
    }
);

Button.displayName = 'Button';
