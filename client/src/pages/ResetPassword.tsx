import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { KeyRound } from 'lucide-react';
import api, { extractApiError } from '../lib/api';
import { pageVariants } from '../lib/motion';
import { usePageMeta } from '../lib/usePageMeta';
import { BrandMark } from '../components/ui/BrandMark';
import { Button } from '../components/ui/Button';
import { Panel } from '../components/ui/Panel';
import { PasswordField } from '../components/ui/PasswordField';
import { StatusBanner } from '../components/ui/StatusBanner';

const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;

const ResetPassword = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();

    const [token] = useState(() => searchParams.get('token')?.trim() || '');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    usePageMeta({
        title: 'HabitFlow | Reset Password',
        description: 'Set a new password for your HabitFlow account.',
        noIndex: true,
    });

    useEffect(() => {
        // Strip the one-time token from the address bar and session history immediately
        if (window.location.search) {
            window.history.replaceState({}, '', '/reset-password');
        }

        // Enforce strict referrer suppression on this sensitive recovery view
        let meta = document.querySelector<HTMLMetaElement>('meta[name="referrer"]');
        if (!meta) {
            meta = document.createElement('meta');
            meta.name = 'referrer';
            document.head.appendChild(meta);
        }
        meta.content = 'no-referrer';
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!token) {
            setError('Reset link is missing or has expired. Ask an administrator for a new one-time link.');
            return;
        }
        if (newPassword.length < MIN_PASSWORD_LENGTH) {
            setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters (passphrases encouraged).`);
            return;
        }
        if (newPassword.length > MAX_PASSWORD_LENGTH) {
            setError(`Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`);
            return;
        }
        if (newPassword.trim().length === 0) {
            setError('Password cannot consist only of whitespace.');
            return;
        }
        if (newPassword !== confirmPassword) {
            setError('New password and confirmation do not match.');
            return;
        }

        try {
            setSubmitting(true);
            await api.post('/auth/reset-password', {
                token,
                newPassword,
                confirmPassword,
            });
            setNewPassword('');
            setConfirmPassword('');
            navigate('/login', {
                replace: true,
                state: {
                    resetNotice: 'Your password has been updated. Sign in with your new password.',
                },
            });
        } catch (err) {
            setError(extractApiError(err, 'Unable to reset password. Request a fresh link if needed.'));
        } finally {
            setSubmitting(false);
        }
    };

    const missingToken = !token;

    return (
        <div className="min-h-screen flex flex-col justify-between bg-page text-main px-6 py-8">
            <header className="mx-auto w-full max-w-[440px] flex items-center justify-between">
                <Link
                    to="/login"
                    className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
                >
                    <BrandMark />
                </Link>
                <span className="font-mono text-xs text-muted">v2.0</span>
            </header>

            <motion.main
                variants={pageVariants}
                initial="initial"
                animate="animate"
                className="mx-auto w-full max-w-[440px] my-auto py-8"
            >
                <Panel surface="card" padding="lg" className="p-6 sm:p-8 flex flex-col gap-6">
                    <div className="flex flex-col gap-1.5">
                        <div className="flex items-center gap-2 text-accent-text">
                            <KeyRound className="h-4 w-4" aria-hidden="true" />
                            <span className="font-mono text-xs uppercase tracking-wider">Account Recovery</span>
                        </div>
                        <h1 className="font-display text-[26px] leading-[32px] font-semibold tracking-tight text-main">
                            Set a new password
                        </h1>
                        <p className="text-sm text-secondary">
                            Choose a unique password or passphrase with at least 12 characters.
                        </p>
                    </div>

                    <AnimatePresence initial={false}>
                        {(error || missingToken) && (
                            <StatusBanner
                                key="reset-msg"
                                type="error"
                                message={
                                    error ||
                                    'Reset link is missing or has expired. Ask an administrator for a new one-time link.'
                                }
                                compact
                            />
                        )}
                    </AnimatePresence>

                    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
                        <PasswordField
                            label="New password"
                            autoComplete="new-password"
                            required
                            maxLength={MAX_PASSWORD_LENGTH}
                            placeholder="At least 12 characters or passphrase"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            showLabel="Show new password"
                            hideLabel="Hide new password"
                            disabled={missingToken || submitting}
                        />

                        <PasswordField
                            label="Confirm new password"
                            autoComplete="new-password"
                            required
                            maxLength={MAX_PASSWORD_LENGTH}
                            placeholder="Repeat your new password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            showLabel="Show password confirmation"
                            hideLabel="Hide password confirmation"
                            disabled={missingToken || submitting}
                        />

                        <p className="text-xs text-muted">
                            Minimum 12 characters (up to 128). Existing active sessions are signed out automatically.
                        </p>

                        <Button
                            type="submit"
                            loading={submitting}
                            disabled={missingToken}
                            className="mt-1 w-full py-2.5"
                        >
                            {submitting ? 'Updating password…' : 'Update password'}
                        </Button>
                    </form>

                    <div className="pt-4 border-t border-border-token flex items-center justify-between text-sm">
                        <span className="text-secondary">Remembered your password?</span>
                        <Link
                            to="/login"
                            className="font-semibold text-accent-text hover:underline"
                        >
                            Back to Sign in
                        </Link>
                    </div>
                </Panel>
            </motion.main>

            <footer className="mx-auto w-full max-w-[440px] flex items-center justify-between text-xs text-muted">
                <div className="flex items-center gap-4">
                    <Link to="/privacy" className="hover:text-main transition-colors duration-150">
                        Privacy
                    </Link>
                    <Link to="/terms" className="hover:text-main transition-colors duration-150">
                        Terms
                    </Link>
                </div>
                <span className="font-mono">HabitFlow</span>
            </footer>
        </div>
    );
};

export default ResetPassword;
