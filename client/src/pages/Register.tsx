import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Mail, User as UserIcon } from 'lucide-react';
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

const Register = () => {
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const { register } = useAuth();
    const navigate = useNavigate();

    usePageMeta({
        title: 'HabitFlow | Create Account',
        description: 'Create a HabitFlow account to build lasting daily routines and track streaks.',
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        const trimmedName = fullName.trim();
        const trimmedEmail = email.trim();

        if (!trimmedName) {
            setError('Enter your full name.');
            return;
        }
        if (trimmedName.length > 80) {
            setError('Full name must be 80 characters or fewer.');
            return;
        }
        if (!trimmedEmail || !isValidEmail(trimmedEmail)) {
            setError('Please enter a valid email address.');
            return;
        }
        if (password.length < 6) {
            setError('Password must be at least 6 characters.');
            return;
        }
        if (password.length > 128) {
            setError('Password must be 128 characters or fewer.');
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
                            Create account
                        </h1>
                        <p className="text-sm text-secondary">Start tracking your daily habits with zero clutter.</p>
                    </div>

                    {/* Mode Navigation */}
                    <nav
                        className="grid grid-cols-2 gap-1 rounded border-[1.5px] border-border-token bg-subtle p-1"
                        aria-label="Authentication mode"
                    >
                        <Link
                            to="/login"
                            className="rounded-sm py-1.5 text-center text-xs font-semibold text-secondary hover:text-main transition-colors duration-150"
                        >
                            Sign in
                        </Link>
                        <Link
                            to="/register"
                            aria-current="page"
                            className="rounded-sm bg-accent py-1.5 text-center text-xs font-semibold text-on-accent"
                        >
                            Create account
                        </Link>
                    </nav>

                    <AnimatePresence initial={false}>
                        {error && <StatusBanner key="register-error" type="error" message={error} compact />}
                    </AnimatePresence>

                    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
                        <TextField
                            label="Full name"
                            type="text"
                            autoComplete="name"
                            required
                            maxLength={80}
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

                        <PasswordField
                            label="Password"
                            autoComplete="new-password"
                            required
                            maxLength={128}
                            placeholder="At least 6 characters"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />

                        <Button type="submit" loading={submitting} className="mt-2 w-full py-2.5">
                            {submitting ? 'Creating account…' : 'Create account'}
                        </Button>
                    </form>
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

export default Register;
