import { AnimatePresence, motion } from 'framer-motion';
import { MOTION_DURATION, MOTION_EASE } from '../../lib/motion';

interface CheckmarkDrawProps {
    checked: boolean;
    className?: string;
}

export const CheckmarkDraw = ({ checked, className = 'h-4 w-4' }: CheckmarkDrawProps) => {
    return (
        <AnimatePresence initial={false}>
            {checked && (
                <motion.svg
                    key="check"
                    viewBox="0 0 16 16"
                    fill="none"
                    className={className}
                    aria-hidden="true"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ duration: MOTION_DURATION.checkbox, ease: MOTION_EASE.outSharp }}
                >
                    <motion.path
                        d="M3.5 8.5L6.5 11.5L12.5 4.5"
                        stroke="currentColor"
                        strokeWidth={2.25}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        exit={{ pathLength: 0 }}
                        transition={{ duration: MOTION_DURATION.checkbox, ease: MOTION_EASE.outSharp }}
                    />
                </motion.svg>
            )}
        </AnimatePresence>
    );
};
