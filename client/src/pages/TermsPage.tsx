import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { pageVariants } from '../lib/motion';
import { usePageMeta } from '../lib/usePageMeta';
import { BrandMark } from '../components/ui/BrandMark';
import { Panel } from '../components/ui/Panel';

const TermsPage = () => {
    const { user } = useAuth();

    usePageMeta({
        title: 'HabitFlow | Terms of Service',
        description: 'Terms governing use of the HabitFlow personal habit ledger.',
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
                        Terms of Service
                    </h1>
                    <p className="text-sm text-secondary">
                        By creating an account or using HabitFlow provided by <strong>[Operator / Entity Name]</strong>, you agree to these terms.
                    </p>
                </div>

                <Panel surface="card" padding="lg" className="space-y-6 text-sm leading-relaxed text-secondary">
                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-main">1. Intended Use</h2>
                        <p>
                            HabitFlow is a personal habit-tracking and consistency ledger intended for informational and
                            self-organization purposes. It does not provide medical, clinical, or therapeutic advice.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-main">2. Account Responsibility</h2>
                        <p>
                            You are responsible for maintaining the confidentiality of your credentials and for activity under
                            your account. Do not attempt to bypass authentication, probe rate limits, or disrupt service availability.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-main">3. Your Content & Backups</h2>
                        <p>
                            You retain ownership of the habits and logs you create. While backups and integrity checks are
                            maintained per operator configuration, you are encouraged to export your JSON ledger periodically
                            from Settings.
                        </p>
                    </section>

                    <section className="space-y-2">
                        <h2 className="font-display text-lg font-semibold text-main">4. Service Availability & Contact</h2>
                        <p>
                            The software is provided &ldquo;as is&rdquo; without warranties of uninterrupted availability.
                            Questions regarding these terms may be directed to{' '}
                            <span className="font-mono text-main">[Contact Email]</span> under the governing law of{' '}
                            <span className="font-mono text-main">[Jurisdiction]</span>.
                        </p>
                    </section>
                </Panel>
            </motion.main>

            <footer className="mx-auto w-full max-w-[720px] pt-6 border-t border-border-token flex items-center justify-between text-xs text-muted">
                <div className="flex items-center gap-4">
                    <Link to="/privacy" className="hover:text-main transition-colors duration-150">
                        Privacy
                    </Link>
                    <Link to="/terms" className="text-main font-medium">
                        Terms
                    </Link>
                </div>
                <span className="font-mono">[Operator / Entity Name]</span>
            </footer>
        </div>
    );
};

export default TermsPage;
