import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, LogOut, CheckCircle2, AlertCircle, Moon, Sun, ArrowUpRight } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import api, { extractApiError } from '../lib/api';
import { toLocalDateString } from '../lib/dates';
import { alertVariants } from '../lib/motion';
import type { UserDataExport } from '../types';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { Panel } from '../components/ui/Panel';

const SettingsPage = () => {
    const { logout } = useAuth();
    const { isDarkMode, toggleTheme } = useTheme();

    const [exporting, setExporting] = useState(false);
    const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    const handleExportData = async () => {
        setStatus(null);
        try {
            setExporting(true);
            const res = await api.get<UserDataExport>('/auth/export');
            const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `habitflow-export-${toLocalDateString(new Date())}.json`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
            setStatus({
                type: 'success',
                text: `Exported ${res.data.habits.length} habits and ${res.data.completions.length} completions.`,
            });
        } catch (err) {
            setStatus({ type: 'error', text: extractApiError(err, 'Failed to export habit data.') });
        } finally {
            setExporting(false);
        }
    };

    return (
        <div className="mx-auto max-w-[760px] flex flex-col gap-8">
            <PageHeader
                eyebrow="PREFERENCES"
                title="Settings"
                subtitle="Configure how HabitFlow looks and manage your browser session."
                actions={
                    <Link
                        to="/profile"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-text hover:underline"
                    >
                        <span>Go to My Profile</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                }
            />

            <AnimatePresence initial={false}>
                {status && (
                    <motion.div
                        key="settings-status"
                        role="status"
                        variants={alertVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        className={
                            status.type === 'success'
                                ? 'rounded border-[1.5px] border-border-token bg-card px-4 py-3 flex items-center gap-2.5 text-main'
                                : 'rounded border-[1.5px] border-danger bg-danger-bg px-4 py-3 flex items-center gap-2.5 text-danger-text'
                        }
                    >
                        {status.type === 'success' ? (
                            <CheckCircle2 className="h-[18px] w-[18px] text-mint-text shrink-0" aria-hidden="true" />
                        ) : (
                            <AlertCircle className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                        )}
                        <span className="text-sm font-medium">{status.text}</span>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Appearance & Data Panel */}
            <Panel surface="card" padding="none" className="divide-y divide-border-token">
                <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex flex-col gap-0.5">
                        <h2 className="text-base font-semibold text-main">Appearance</h2>
                        <p className="text-sm text-secondary">
                            Choose between Warm White and Charcoal surfaces. Stored on this browser.
                        </p>
                    </div>
                    <div
                        className="inline-flex rounded border-[1.5px] border-border-token bg-subtle p-1 self-start sm:self-auto"
                        role="group"
                        aria-label="Theme selection"
                    >
                        <button
                            type="button"
                            aria-pressed={!isDarkMode}
                            onClick={() => isDarkMode && toggleTheme()}
                            className={clsx(
                                'inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-semibold transition-colors duration-150 cursor-pointer',
                                !isDarkMode
                                    ? 'bg-accent text-on-accent'
                                    : 'text-secondary hover:text-main'
                            )}
                        >
                            <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Warm White</span>
                        </button>
                        <button
                            type="button"
                            aria-pressed={isDarkMode}
                            onClick={() => !isDarkMode && toggleTheme()}
                            className={clsx(
                                'inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-semibold transition-colors duration-150 cursor-pointer',
                                isDarkMode
                                    ? 'bg-accent text-on-accent'
                                    : 'text-secondary hover:text-main'
                            )}
                        >
                            <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Charcoal</span>
                        </button>
                    </div>
                </div>

                <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex flex-col gap-0.5">
                        <h2 className="text-base font-semibold text-main">Export ledger data</h2>
                        <p className="text-sm text-secondary">
                            Download a JSON copy of your habits and completion history.
                        </p>
                    </div>
                    <Button
                        variant="secondary"
                        size="sm"
                        loading={exporting}
                        onClick={() => void handleExportData()}
                        className="self-start sm:self-auto"
                    >
                        {!exporting && <Download className="h-4 w-4 text-secondary" aria-hidden="true" />}
                        <span>{exporting ? 'Exporting…' : 'Export JSON'}</span>
                    </Button>
                </div>
            </Panel>

            {/* Session Panel */}
            <Panel
                surface="card"
                padding="lg"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
                <div className="flex flex-col gap-0.5">
                    <h2 className="text-base font-semibold text-main">Session</h2>
                    <p className="text-sm text-secondary">Sign out of your HabitFlow account on this browser.</p>
                </div>
                <Button
                    variant="danger"
                    size="sm"
                    onClick={() => void logout()}
                    className="self-start sm:self-auto"
                >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Sign out</span>
                </Button>
            </Panel>
        </div>
    );
};

export default SettingsPage;
