import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Mail, Lock, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../lib/api';
import { alertVariants, pageVariants } from '../lib/motion';
import { BrandMark } from '../components/ui/BrandMark';
import { Button } from '../components/ui/Button';
import { Panel } from '../components/ui/Panel';
import { TextField } from '../components/ui/TextField';

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const { login } = useAuth();
    const navigate = useNavigate();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        const trimmedEmail = email.trim();
        if (!trimmedEmail || !password) {
            setError('Enter your email address and password.');
            return;
        }

        try {
            setSubmitting(true);
            await login({ email: trimmedEmail, password });
            navigate('/', { replace: true });
        } catch (err) {
            setError(extractApiError(err, 'Unable to sign in. Check your credentials and try again.'));
        } finally {
            setSubmitting(false);
        }
    };

    const fillDemoAccount = () => {
        setEmail('alex@habitflow.app');
        setPassword('demo1234');
        setError('');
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
                            Sign in
                        </h1>
                        <p className="text-sm text-muted">Continue to your daily habit ledger.</p>
                    </div>

                    {/* Mode Switcher */}
                    <div
                        className="grid grid-cols-2 gap-1 rounded border-[1.5px] border-border-token bg-sidebar p-1"
                        role="tablist"
                        aria-label="Authentication mode"
                    >
                        <span
                            role="tab"
                            aria-selected="true"
                            className="rounded-sm border border-accent bg-mint-soft py-1.5 text-center text-xs font-semibold text-main"
                        >
                            Sign in
                        </span>
                        <Link
                            to="/register"
                            role="tab"
                            aria-selected="false"
                            className="rounded-sm py-1.5 text-center text-xs font-semibold text-muted hover:text-main transition-colors duration-150"
                        >
                            Create account
                        </Link>
                    </div>

                    <AnimatePresence initial={false}>
                        {error && (
                            <motion.div
                                key="login-error"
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
                            autoComplete="current-password"
                            required
                            placeholder="Enter your password"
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
                            {submitting ? 'Signing in…' : 'Sign in'}
                        </Button>
                    </form>

                    {import.meta.env.DEV && (
                        <div className="pt-4 border-t border-border-token flex items-center justify-between gap-3">
                            <span className="text-sm text-muted">Testing locally?</span>
                            <Button variant="secondary" size="sm" onClick={fillDemoAccount}>
                                Fill demo account
                            </Button>
                        </div>
                    )}
                </Panel>
            </motion.main>

            <footer className="mx-auto w-full max-w-[420px] flex items-center justify-between text-muted">
                <span className="font-mono text-xs">SQLITE · PRISMA</span>
                <span className="text-xs sm:text-sm">Minimalist Habit Ledger</span>
            </footer>
        </div>
    );
};

export default Login;
