import { forwardRef, useId } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import clsx from 'clsx';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
    label: string;
    error?: string;
    leadingIcon?: ReactNode;
    trailingAction?: ReactNode;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(
    ({ label, error, leadingIcon, trailingAction, id, className, ...props }, ref) => {
        const generatedId = useId();
        const inputId = id || generatedId;

        return (
            <div className="flex flex-col gap-1.5">
                <label htmlFor={inputId} className="text-xs font-medium text-main">
                    {label}
                </label>
                <div className="relative flex items-center">
                    {leadingIcon && (
                        <span className="pointer-events-none absolute left-3 text-muted flex items-center" aria-hidden="true">
                            {leadingIcon}
                        </span>
                    )}
                    <input
                        ref={ref}
                        id={inputId}
                        aria-invalid={error ? 'true' : undefined}
                        className={clsx(
                            'w-full rounded border-[1.5px] bg-card py-2.5 text-sm text-main placeholder:text-muted/70 transition-colors focus:border-ink focus:outline-none focus:ring-2 focus:ring-ochre/25',
                            error ? 'border-danger' : 'border-warm-border',
                            leadingIcon ? 'pl-10' : 'pl-3.5',
                            trailingAction ? 'pr-11' : 'pr-3.5',
                            className
                        )}
                        {...props}
                    />
                    {trailingAction && (
                        <div className="absolute right-2 flex items-center">{trailingAction}</div>
                    )}
                </div>
                {error && (
                    <p className="text-xs font-medium text-danger" role="alert">
                        {error}
                    </p>
                )}
            </div>
        );
    }
);

TextField.displayName = 'TextField';
