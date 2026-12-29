import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { pageVariants } from '../lib/motion';
import { usePageMeta } from '../lib/usePageMeta';
import { BrandMark } from '../components/ui/BrandMark';
import { Panel } from '../components/ui/Panel';

const PrivacyPage = () => {
    const { user } = useAuth();

    usePageMeta({
        title: 'HabitFlow | Privacy Policy',
        description: 'How HabitFlow stores and protects your account and habit-tracking records.',
    });

    return (
        <div className="min-h-screen flex flex-col bg-page text-main px-6 py-8">
            <header className="mx-auto w-full max-w-[720px] flex items-center justify-between pb-6 border-b border-border-token">
                <Link
                    to={user ? '/' : '/login'}
                    className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
                >
                    <BrandMark />
                </Link>
                <Link
                    to={user ? '/' : '/login'}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-text hover:underline"
                >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{user ? 'Back to dashboard' : 'Back to sign in'}</span>
                </Link>
            </header>

            <motion.main
                variants={pageVariants}
                initial="initial"
                animate="animate"
                className="mx-auto w-full max-w-[720px] py-8 flex flex-col gap-6"
            >
                <div className="flex flex-col gap-1.5">
                    <span className="font-mono text-[11px] text-muted uppercase tracking-[0.12em]">
                        LEGAL · EFFECTIVE [Insert Effective Date]
                    </span>
                    <h1 className="font-display text-3xl font-bold tracking-tight text-main">
                        Privacy Policy
                    </h1>
                    <p className="text-sm text-secondary">
                        This notice explains how <strong>[Operator / Entity Name]</strong> handles information inside HabitFlow.
                    </p>
                </div>

                <Panel surface="card" padding="lg" className="space-y-6 text-sm leading-relaxed text-secondary">
                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-main">1. Data You Provide</h2>
                        <p>
                            When you register and use HabitFlow, the application stores your email address, display name,
                            optional avatar URL, hashed password (hashed with bcrypt — plaintext passwords are never saved),
                            habit definitions (names, icons, marker colors, active/archived status), and daily completion dates
                            in its configured SQLite database.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-main">2. Cookies & Local Storage</h2>
                        <p>
                            HabitFlow sets a single HTTP-only session cookie named <code className="font-mono text-main">token</code> strictly
                            to authenticate your session (marked <code className="font-mono text-main">SameSite=Lax</code> and{' '}
                            <code className="font-mono text-main">Secure</code> in HTTPS production deployments). Your browser also
                            stores your interface theme preference (<code className="font-mono text-main">theme</code>) in local storage.
                            HabitFlow does not run third-party advertising trackers.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-main">3. Data Access, Export & Deletion</h2>
                        <p>
                            Authenticated users can export their habit and completion records as JSON at any time from Settings,
                            update their profile details, change their password, or delete individual habits (which removes
                            associated completion records).
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-main">4. Security & Operator Contact</h2>
                        <p>
                            Active sessions can be revoked via Sign out or password changes. For full account deletion,
                            data inquiries, or administrator-assisted password recovery, contact{' '}
                            <span className="font-mono text-main">[Contact Email]</span>.
                        </p>
                    </section>
                </Panel>
            </motion.main>

            <footer className="mx-auto w-full max-w-[720px] pt-6 border-t border-border-token flex items-center justify-between text-xs text-muted">
                <div className="flex items-center gap-4">
                    <Link to="/privacy" className="text-main font-medium">
                        Privacy
                    </Link>
                    <Link to="/terms" className="hover:text-main transition-colors duration-150">
                        Terms
                    </Link>
                </div>
                <span className="font-mono">[Operator / Entity Name]</span>
            </footer>
        </div>
    );
};

export default PrivacyPage;
