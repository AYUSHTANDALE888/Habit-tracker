import { forwardRef, useId } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';
import { alertVariants } from '../../lib/motion';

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
                <label htmlFor={inputId} className="text-xs font-medium text-secondary">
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
                            'w-full rounded border-[1.5px] bg-page py-2.5 text-sm text-main placeholder:text-muted transition-[border-color,box-shadow,background-color] duration-150 ease-out focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25',
                            error ? 'border-danger' : 'border-border-token hover:border-muted',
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
                <AnimatePresence initial={false}>
                    {error && (
                        <motion.p
                            key="field-error"
                            variants={alertVariants}
                            initial="initial"
                            animate="animate"
                            exit="exit"
                            className="text-xs font-medium text-danger"
                            role="alert"
                        >
                            {error}
                        </motion.p>
                    )}
                </AnimatePresence>
            </div>
        );
    }
);

TextField.displayName = 'TextField';
