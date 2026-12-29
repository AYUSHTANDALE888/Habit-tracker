import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, X } from 'lucide-react';
import { alertVariants, dialogBackdropVariants, dialogPanelVariants } from '../../lib/motion';
import { Button } from './Button';
import { Panel } from './Panel';

export const LoadingState = ({ label = 'Loading ledger…' }: { label?: string }) => {
    return (
        <div className="flex flex-col gap-4 py-6" role="status" aria-live="polite">
            <span className="sr-only">{label}</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[0, 1, 2].map((i) => (
                    <div
                        key={i}
                        className="h-24 rounded-md border-[1.5px] border-border-token bg-card opacity-75"
                    />
                ))}
            </div>
            <div className="space-y-2.5">
                {[0, 1, 2, 3].map((i) => (
                    <div
                        key={i}
                        className="h-16 rounded border-[1.5px] border-border-token bg-card opacity-75"
                    />
                ))}
            </div>
        </div>
    );
};

export const EmptyState = ({
    title,
    description,
    action,
}: {
    title: string;
    description: string;
    action?: ReactNode;
}) => {
    return (
        <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
            <Panel surface="card" padding="lg" className="flex flex-col items-start gap-3">
                <div className="space-y-1">
                    <h2 className="font-display text-lg font-semibold text-main">{title}</h2>
                    <p className="text-sm text-secondary max-w-md">{description}</p>
                </div>
                {action && <div className="pt-1">{action}</div>}
            </Panel>
        </motion.div>
    );
};

export const ErrorBanner = ({
    message,
    onRetry,
}: {
    message: string;
    onRetry?: () => void;
}) => {
    return (
        <motion.div
            role="alert"
            variants={alertVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="rounded border-[1.5px] border-danger bg-danger-bg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-danger-text"
        >
            <div className="flex items-center gap-2.5 min-w-0">
                <AlertCircle className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                <p className="text-sm font-medium">{message}</p>
            </div>
            {onRetry && (
                <Button variant="secondary" size="sm" onClick={onRetry}>
                    Retry
                </Button>
            )}
        </motion.div>
    );
};

interface ConfirmDialogProps {
    isOpen: boolean;
    title: string;
    description: string;
    confirmLabel?: string;
    loading?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}

const FOCUSABLE_SELECTOR =
    'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const ConfirmDialog = ({
    isOpen,
    title,
    description,
    confirmLabel = 'Delete',
    loading = false,
    onConfirm,
    onCancel,
}: ConfirmDialogProps) => {
    const dialogRef = useRef<HTMLDivElement>(null);
    const cancelRef = useRef<HTMLButtonElement>(null);
    const previousFocusRef = useRef<HTMLElement | null>(null);
    const onCancelRef = useRef(onCancel);
    const loadingRef = useRef(loading);

    useEffect(() => {
        onCancelRef.current = onCancel;
    }, [onCancel]);

    useEffect(() => {
        loadingRef.current = loading;
    }, [loading]);

    useEffect(() => {
        if (!isOpen) return;

        previousFocusRef.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;

        const rootEl = document.getElementById('root');
        if (rootEl) {
            rootEl.setAttribute('aria-hidden', 'true');
            rootEl.setAttribute('inert', '');
        }

        const focusTimer = window.setTimeout(() => {
            cancelRef.current?.focus();
        }, 0);

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !loadingRef.current) {
                e.preventDefault();
                onCancelRef.current();
                return;
            }

            if (e.key === 'Tab' && dialogRef.current) {
                const focusables = Array.from(
                    dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
                ).filter((el) => el.offsetParent !== null);

                if (focusables.length === 0) {
                    e.preventDefault();
                    return;
                }

                const first = focusables[0];
                const last = focusables[focusables.length - 1];
                const active = document.activeElement;

                if (e.shiftKey) {
                    if (active === first || !dialogRef.current.contains(active)) {
                        e.preventDefault();
                        last.focus();
                    }
                } else if (active === last || !dialogRef.current.contains(active)) {
                    e.preventDefault();
                    first.focus();
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.clearTimeout(focusTimer);
            window.removeEventListener('keydown', handleKeyDown);
            if (rootEl) {
                rootEl.removeAttribute('aria-hidden');
                rootEl.removeAttribute('inert');
            }
            const prev = previousFocusRef.current;
            previousFocusRef.current = null;
            prev?.focus();
        };
    }, [isOpen]);

    const content = (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    key="confirm-backdrop"
                    variants={dialogBackdropVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
                    onClick={() => !loading && onCancel()}
                >
                    <motion.div
                        ref={dialogRef}
                        key="confirm-panel"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="confirm-dialog-title"
                        aria-describedby="confirm-dialog-desc"
                        variants={dialogPanelVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        className="w-full max-w-md rounded-md border-[1.5px] border-border-token bg-card p-6 space-y-5"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-4">
                            <div className="space-y-1">
                                <h2 id="confirm-dialog-title" className="font-display text-xl font-semibold text-main">
                                    {title}
                                </h2>
                                <p id="confirm-dialog-desc" className="text-sm text-secondary">
                                    {description}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={onCancel}
                                disabled={loading}
                                aria-label="Close dialog"
                                className="flex h-8 w-8 items-center justify-center rounded border border-transparent text-muted hover:border-border-token hover:text-main transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer disabled:opacity-50"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="flex items-center justify-end gap-2.5 pt-2">
                            <Button ref={cancelRef} variant="secondary" size="sm" onClick={onCancel} disabled={loading}>
                                Cancel
                            </Button>
                            <Button variant="danger" size="sm" onClick={onConfirm} loading={loading}>
                                {loading ? 'Deleting…' : confirmLabel}
                            </Button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );

    if (typeof document === 'undefined') {
        return null;
    }

    return createPortal(content, document.body);
};
