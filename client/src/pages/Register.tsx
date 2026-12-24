import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Mail, Lock, Eye, EyeOff, AlertCircle, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../lib/api';
import { alertVariants, pageVariants } from '../lib/motion';
import { BrandMark } from '../components/ui/BrandMark';
import { Button } from '../components/ui/Button';
import { Panel } from '../components/ui/Panel';
import { TextField } from '../components/ui/TextField';

const Register = () => {
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const { register } = useAuth();
    const navigate = useNavigate();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        const trimmedName = fullName.trim();
        const trimmedEmail = email.trim();

        if (!trimmedName) {
            setError('Enter your full name.');
            return;
        }
        if (!trimmedEmail) {
            setError('Enter a valid email address.');
            return;
        }
        if (password.length < 6) {
            setError('Password must be at least 6 characters.');
            return;
        }

        try {
            setSubmitting(true);
            await register({
                fullName: trimmedName,
                email: trimmedEmail,
                password,
            });
            navigate('/', { replace: true });
        } catch (err) {
            setError(extractApiError(err, 'Unable to create account. Please try again.'));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen flex flex-col justify-between bg-page text-main px-6 py-8">
            <header className="mx-auto w-full max-w-[420px] flex items-center justify-between">
                <BrandMark />
                <span className="font-mono text-xs text-muted">v2.0</span>
            </header>

            <motion.main
                variants={pageVariants}
                initial="initial"
                animate="animate"
                className="mx-auto w-full max-w-[420px] my-auto py-8"
            >
                <Panel surface="card" padding="lg" className="p-6 sm:p-8 flex flex-col gap-6">
                    <div className="flex flex-col gap-1.5">
                        <h1 className="font-display text-[28px] leading-[34px] font-semibold tracking-tight text-main">
                            Create account
                        </h1>
                        <p className="text-sm text-muted">Start tracking your daily habits with zero clutter.</p>
                    </div>

                    {/* Mode Switcher */}
                    <div
                        className="grid grid-cols-2 gap-1 rounded border-[1.5px] border-border-token bg-sidebar p-1"
                        role="tablist"
                        aria-label="Authentication mode"
                    >
                        <Link
                            to="/login"
                            role="tab"
                            aria-selected="false"
                            className="rounded-sm py-1.5 text-center text-xs font-semibold text-muted hover:text-main transition-colors duration-150"
                        >
                            Sign in
                        </Link>
                        <span
                            role="tab"
                            aria-selected="true"
                            className="rounded-sm border border-accent bg-mint-soft py-1.5 text-center text-xs font-semibold text-main"
                        >
                            Create account
                        </span>
                    </div>

                    <AnimatePresence initial={false}>
                        {error && (
                            <motion.div
                                key="register-error"
                                role="alert"
                                variants={alertVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                className="rounded border-[1.5px] border-danger bg-danger-bg px-3.5 py-2.5 flex items-center gap-2.5 text-danger-text"
                            >
                                <AlertCircle className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                                <span className="text-sm">{error}</span>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
                        <TextField
                            label="Full name"
                            type="text"
                            autoComplete="name"
                            required
                            placeholder="Alex Rivera"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            leadingIcon={<UserIcon className="h-[18px] w-[18px]" />}
                        />

                        <TextField
                            label="Email address"
                            type="email"
                            autoComplete="email"
                            inputMode="email"
                            required
                            placeholder="alex@habitflow.app"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            leadingIcon={<Mail className="h-[18px] w-[18px]" />}
                        />

                        <TextField
                            label="Password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            required
                            placeholder="At least 6 characters"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            leadingIcon={<Lock className="h-[18px] w-[18px]" />}
                            trailingAction={
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                                    className="flex h-7 w-7 items-center justify-center rounded-sm text-muted hover:text-accent-text transition-colors duration-150 cursor-pointer"
                                >
                                    <AnimatePresence mode="wait" initial={false}>
                                        <motion.span
                                            key={showPassword ? 'hide' : 'show'}
                                            initial={{ opacity: 0, scale: 0.85 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            exit={{ opacity: 0, scale: 0.85 }}
                                            transition={{ duration: 0.12, ease: 'easeOut' }}
                                            className="flex items-center"
                                        >
                                            {showPassword ? (
                                                <EyeOff className="h-[18px] w-[18px]" />
                                            ) : (
                                                <Eye className="h-[18px] w-[18px]" />
                                            )}
                                        </motion.span>
                                    </AnimatePresence>
                                </button>
                            }
                        />

                        <Button type="submit" loading={submitting} className="mt-2 w-full py-2.5">
                            {submitting ? 'Creating account…' : 'Create account'}
                        </Button>
                    </form>
                </Panel>
            </motion.main>

            <footer className="mx-auto w-full max-w-[420px] flex items-center justify-between text-muted">
                <span className="font-mono text-xs">SQLITE · PRISMA</span>
                <span className="text-xs sm:text-sm">Minimalist Habit Ledger</span>
            </footer>
        </div>
    );
};

export default Register;
