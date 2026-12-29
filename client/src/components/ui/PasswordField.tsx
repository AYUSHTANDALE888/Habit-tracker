import { useState } from 'react';
import type { InputHTMLAttributes } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { TextField } from './TextField';

interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
    label: string;
    error?: string;
    showLabel?: string;
    hideLabel?: string;
    iconSizeClass?: string;
}

export const PasswordField = ({
    label,
    error,
    showLabel = 'Show password',
    hideLabel = 'Hide password',
    iconSizeClass = 'h-[18px] w-[18px]',
    ...props
}: PasswordFieldProps) => {
    const [visible, setVisible] = useState(false);

    return (
        <TextField
            label={label}
            error={error}
            type={visible ? 'text' : 'password'}
            leadingIcon={<Lock className={iconSizeClass} />}
            trailingAction={
                <button
                    type="button"
                    onClick={() => setVisible((prev) => !prev)}
                    aria-label={visible ? hideLabel : showLabel}
                    aria-pressed={visible}
                    className="flex h-7 w-7 items-center justify-center rounded-sm text-muted hover:text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent transition-colors duration-150 cursor-pointer"
                >
                    <AnimatePresence mode="wait" initial={false}>
                        <motion.span
                            key={visible ? 'hide' : 'show'}
                            initial={{ opacity: 0, scale: 0.85 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.85 }}
                            transition={{ duration: 0.12, ease: 'easeOut' }}
                            className="flex items-center"
                        >
                            {visible ? (
                                <EyeOff className={iconSizeClass} />
                            ) : (
                                <Eye className={iconSizeClass} />
                            )}
                        </motion.span>
                    </AnimatePresence>
                </button>
            }
            {...props}
        />
    );
};
