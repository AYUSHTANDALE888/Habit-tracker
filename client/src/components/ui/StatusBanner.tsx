import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { alertVariants } from '../../lib/motion';

interface StatusBannerProps {
    type: 'success' | 'error';
    message: string;
    compact?: boolean;
}

export const StatusBanner = ({ type, message, compact = false }: StatusBannerProps) => {
    const isError = type === 'error';

    return (
        <motion.div
            role={isError ? 'alert' : 'status'}
            aria-live={isError ? 'assertive' : 'polite'}
            variants={alertVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className={
                isError
                    ? `rounded border-[1.5px] border-danger bg-danger-bg px-4 ${compact ? 'py-2.5' : 'py-3'} flex items-center gap-2.5 text-danger-text`
                    : `rounded border-[1.5px] border-border-token bg-card px-4 ${compact ? 'py-2.5' : 'py-3'} flex items-center gap-2.5 text-main`
            }
        >
            {isError ? (
                <AlertCircle className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            ) : (
                <CheckCircle2 className="h-[18px] w-[18px] text-mint-text shrink-0" aria-hidden="true" />
            )}
            <span className="text-sm font-medium">{message}</span>
        </motion.div>
    );
};
