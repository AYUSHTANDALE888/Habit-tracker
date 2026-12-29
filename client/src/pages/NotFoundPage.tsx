import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { pageVariants } from '../lib/motion';
import { usePageMeta } from '../lib/usePageMeta';
import { BrandMark } from '../components/ui/BrandMark';
import { Panel } from '../components/ui/Panel';

const NotFoundPage = () => {
    const { user } = useAuth();

    usePageMeta({
        title: 'HabitFlow | Page Not Found',
        description: 'The requested HabitFlow page could not be found.',
        noIndex: true,
    });

    return (
        <div className="min-h-screen flex flex-col justify-between bg-page text-main px-6 py-8">
            <header className="mx-auto w-full max-w-[460px] flex items-center justify-between">
                <Link
                    to={user ? '/' : '/login'}
                    className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
                >
                    <BrandMark />
                </Link>
                <span className="font-mono text-xs text-muted">404</span>
            </header>

            <motion.main
                variants={pageVariants}
                initial="initial"
                animate="animate"
                className="mx-auto w-full max-w-[460px] my-auto py-8"
            >
                <Panel surface="card" padding="lg" className="p-6 sm:p-8 flex flex-col gap-5">
                    <div className="flex flex-col gap-1.5">
                        <span className="font-mono text-xs font-medium text-muted uppercase tracking-[0.12em]">
                            ERROR · 404
                        </span>
                        <h1 className="font-display text-[28px] leading-[34px] font-bold tracking-tight text-main">
                            Page not found
                        </h1>
                        <p className="text-sm text-secondary">
                            The route you requested does not exist or may have moved.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                        {user ? (
                            <Link
                                to="/"
                                className="inline-flex items-center gap-2 rounded border-[1.5px] border-b-[3px] border-accent bg-accent px-4 py-2 text-xs font-semibold text-on-accent hover:bg-accent-hover transition-[background-color,transform] duration-150 active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page"
                            >
                                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                                <span>Return to dashboard</span>
                            </Link>
                        ) : (
                            <>
                                <Link
                                    to="/login"
                                    className="inline-flex items-center gap-2 rounded border-[1.5px] border-b-[3px] border-accent bg-accent px-4 py-2 text-xs font-semibold text-on-accent hover:bg-accent-hover transition-[background-color,transform] duration-150 active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page"
                                >
                                    <LogIn className="h-4 w-4" aria-hidden="true" />
                                    <span>Sign in</span>
                                </Link>
                                <Link
                                    to="/register"
                                    className="inline-flex items-center gap-2 rounded border-[1.5px] border-border-token bg-subtle px-4 py-2 text-xs font-semibold text-main hover:bg-elevated transition-[background-color,transform] duration-150 active:translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                                >
                                    Create account
                                </Link>
                            </>
                        )}
                    </div>
                </Panel>
            </motion.main>

            <footer className="mx-auto w-full max-w-[460px] flex items-center justify-between text-xs text-muted">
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

export default NotFoundPage;
