import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../lib/api';
import { isValidEmail } from '../lib/colors';
import { pageVariants } from '../lib/motion';
import { usePageMeta } from '../lib/usePageMeta';
import { BrandMark } from '../components/ui/BrandMark';
import { Button } from '../components/ui/Button';
import { Panel } from '../components/ui/Panel';
import { PasswordField } from '../components/ui/PasswordField';
import { StatusBanner } from '../components/ui/StatusBanner';
import { TextField } from '../components/ui/TextField';

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const { login, sessionNotice, clearSessionNotice } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [resetNotice, setResetNotice] = useState(
        () => (location.state as { resetNotice?: string } | null)?.resetNotice || ''
    );

    usePageMeta({
        title: 'HabitFlow | Sign In',
        description: 'Sign in to HabitFlow to track your daily habits, streaks, and consistency.',
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setResetNotice('');
        clearSessionNotice();

        const trimmedEmail = email.trim();
        if (!trimmedEmail || !password) {
            setError('Enter your email address and password.');
            return;
        }
        if (!isValidEmail(trimmedEmail)) {
            setError('Please enter a valid email address.');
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
        clearSessionNotice();
    };

    const displayMessage = error || sessionNotice || '';

    return (
        <div className="min-h-screen flex flex-col justify-between bg-page text-main px-6 py-8">
            <header className="mx-auto w-full max-w-[420px] flex items-center justify-between">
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
                className="mx-auto w-full max-w-[420px] my-auto py-8"
            >
                <Panel surface="card" padding="lg" className="p-6 sm:p-8 flex flex-col gap-6">
                    <div className="flex flex-col gap-1.5">
                        <h1 className="font-display text-[28px] leading-[34px] font-semibold tracking-tight text-main">
                            Sign in
                        </h1>
                        <p className="text-sm text-secondary">Continue to your daily habit ledger.</p>
                    </div>

                    {/* Mode Navigation */}
                    <nav
                        className="grid grid-cols-2 gap-1 rounded border-[1.5px] border-border-token bg-subtle p-1"
                        aria-label="Authentication mode"
                    >
                        <Link
                            to="/login"
                            aria-current="page"
                            className="rounded-sm bg-accent py-1.5 text-center text-xs font-semibold text-on-accent"
                        >
                            Sign in
                        </Link>
                        <Link
                            to="/register"
                            className="rounded-sm py-1.5 text-center text-xs font-semibold text-secondary hover:text-main transition-colors duration-150"
                        >
                            Create account
                        </Link>
                    </nav>

                    <AnimatePresence initial={false}>
                        {resetNotice && !displayMessage && (
                            <StatusBanner key="login-reset-ok" type="success" message={resetNotice} compact />
                        )}
                        {displayMessage && (
                            <StatusBanner key="login-msg" type="error" message={displayMessage} compact />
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

                        <PasswordField
                            label="Password"
                            autoComplete="current-password"
                            required
                            placeholder="Enter your password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />

                        <Button type="submit" loading={submitting} className="mt-2 w-full py-2.5">
                            {submitting ? 'Signing in…' : 'Sign in'}
                        </Button>
                    </form>

                    {import.meta.env.DEV && (
                        <div className="pt-4 border-t border-border-token flex items-center justify-between gap-3">
                            <span className="text-sm text-secondary">Testing locally?</span>
                            <Button variant="secondary" size="sm" onClick={fillDemoAccount}>
                                Fill demo account
                            </Button>
                        </div>
                    )}
                </Panel>
            </motion.main>

            <footer className="mx-auto w-full max-w-[420px] flex items-center justify-between text-xs text-muted">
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

export default Login;
