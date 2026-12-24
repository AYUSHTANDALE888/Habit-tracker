import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
    Download,
    LogOut,
    CheckCircle2,
    AlertCircle,
    Moon,
    Sun,
    ArrowUpRight,
    Lock,
    Eye,
    EyeOff,
    Shield,
} from 'lucide-react';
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
import { TextField } from '../components/ui/TextField';

const SettingsPage = () => {
    const { logout, changePassword } = useAuth();
    const { isDarkMode, toggleTheme } = useTheme();

    // Data export state
    const [exporting, setExporting] = useState(false);
    const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    // Account security / password change state
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showCurrentPw, setShowCurrentPw] = useState(false);
    const [showNewPw, setShowNewPw] = useState(false);
    const [showConfirmPw, setShowConfirmPw] = useState(false);
    const [savingPassword, setSavingPassword] = useState(false);
    const [passwordStatus, setPasswordStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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

    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setPasswordStatus(null);

        if (!currentPassword) {
            setPasswordStatus({ type: 'error', text: 'Enter your current password.' });
            return;
        }
        if (newPassword.length < 6) {
            setPasswordStatus({ type: 'error', text: 'New password must be at least 6 characters.' });
            return;
        }
        if (newPassword !== confirmPassword) {
            setPasswordStatus({ type: 'error', text: 'New password and confirmation do not match.' });
            return;
        }
        if (currentPassword === newPassword) {
            setPasswordStatus({
                type: 'error',
                text: 'New password must be different from your current password.',
            });
            return;
        }

        try {
            setSavingPassword(true);
            await changePassword({
                currentPassword,
                newPassword,
                confirmPassword,
            });
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
            setPasswordStatus({ type: 'success', text: 'Password updated successfully.' });
        } catch (err) {
            setPasswordStatus({ type: 'error', text: extractApiError(err, 'Unable to update password.') });
        } finally {
            setSavingPassword(false);
        }
    };

    return (
        <div className="mx-auto max-w-[760px] flex flex-col gap-8">
            <PageHeader
                eyebrow="PREFERENCES & SECURITY"
                title="Settings"
                subtitle="Configure HabitFlow preferences, account security and your browser session."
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

            {/* A. Appearance & Data Panel */}
            <section className="flex flex-col gap-3" aria-label="Appearance">
                <h2 className="font-display text-xl font-semibold text-main">Appearance</h2>

                <Panel surface="card" padding="none" className="divide-y divide-border-token">
                    <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex flex-col gap-0.5">
                            <h3 className="text-base font-semibold text-main">Theme</h3>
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
                            <h3 className="text-base font-semibold text-main">Export ledger data</h3>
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
            </section>

            {/* B. Account Security */}
            <section className="flex flex-col gap-3" aria-label="Account Security">
                <div className="flex flex-col gap-0.5">
                    <h2 className="font-display text-xl font-semibold text-main">Account Security</h2>
                    <p className="text-sm text-secondary">
                        Manage your password and keep your HabitFlow account secure.
                    </p>
                </div>

                <Panel surface="card" padding="lg" className="flex flex-col gap-5">
                    <AnimatePresence initial={false}>
                        {passwordStatus && (
                            <motion.div
                                key="password-status"
                                role="status"
                                variants={alertVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                className={
                                    passwordStatus.type === 'success'
                                        ? 'rounded border-[1.5px] border-border-token bg-subtle px-4 py-3 flex items-center gap-2.5 text-main'
                                        : 'rounded border-[1.5px] border-danger bg-danger-bg px-4 py-3 flex items-center gap-2.5 text-danger-text'
                                }
                            >
                                {passwordStatus.type === 'success' ? (
                                    <CheckCircle2 className="h-[18px] w-[18px] text-mint-text shrink-0" aria-hidden="true" />
                                ) : (
                                    <AlertCircle className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                                )}
                                <span className="text-sm font-medium">{passwordStatus.text}</span>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    <form onSubmit={handleChangePassword} className="flex flex-col gap-4" noValidate>
                        <TextField
                            label="Current password"
                            type={showCurrentPw ? 'text' : 'password'}
                            autoComplete="current-password"
                            required
                            placeholder="Enter current password"
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            leadingIcon={<Lock className="h-4 w-4" />}
                            trailingAction={
                                <button
                                    type="button"
                                    onClick={() => setShowCurrentPw((p) => !p)}
                                    aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                                    className="flex h-7 w-7 items-center justify-center rounded-sm text-muted hover:text-main transition-colors duration-150 cursor-pointer"
                                >
                                    {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                            }
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <TextField
                                label="New password"
                                type={showNewPw ? 'text' : 'password'}
                                autoComplete="new-password"
                                required
                                placeholder="At least 6 characters"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                leadingIcon={<Lock className="h-4 w-4" />}
                                trailingAction={
                                    <button
                                        type="button"
                                        onClick={() => setShowNewPw((p) => !p)}
                                        aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                                        className="flex h-7 w-7 items-center justify-center rounded-sm text-muted hover:text-main transition-colors duration-150 cursor-pointer"
                                    >
                                        {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </button>
                                }
                            />

                            <TextField
                                label="Confirm new password"
                                type={showConfirmPw ? 'text' : 'password'}
                                autoComplete="new-password"
                                required
                                placeholder="Repeat new password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                leadingIcon={<Lock className="h-4 w-4" />}
                                trailingAction={
                                    <button
                                        type="button"
                                        onClick={() => setShowConfirmPw((p) => !p)}
                                        aria-label={showConfirmPw ? 'Hide password confirmation' : 'Show password confirmation'}
                                        className="flex h-7 w-7 items-center justify-center rounded-sm text-muted hover:text-main transition-colors duration-150 cursor-pointer"
                                    >
                                        {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </button>
                                }
                            />
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-border-token">
                            <p className="text-xs text-muted">
                                Minimum 6 characters. Required to differ from your current password.
                            </p>
                            <Button type="submit" size="sm" loading={savingPassword} className="self-start sm:self-auto">
                                {savingPassword ? 'Updating password…' : 'Update password'}
                            </Button>
                        </div>
                    </form>
                </Panel>
            </section>

            {/* C. Session Management */}
            <section className="flex flex-col gap-3" aria-label="Session Management">
                <h2 className="font-display text-xl font-semibold text-main">Session</h2>

                <Panel
                    surface="card"
                    padding="lg"
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                    <div className="flex flex-col gap-1">
                        <p className="inline-flex items-center gap-2 text-sm font-semibold text-main">
                            <Shield className="h-4 w-4 text-accent-text shrink-0" aria-hidden="true" />
                            <span>Current browser session</span>
                        </p>
                        <p className="text-sm text-secondary">
                            Authenticated via httpOnly cookie session (7-day expiry). Sign out to clear it on this browser.
                        </p>
                    </div>
                    <Button
                        variant="danger"
                        size="sm"
                        onClick={() => void logout()}
                        className="self-start sm:self-auto shrink-0"
                    >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        <span>Sign out</span>
                    </Button>
                </Panel>
            </section>
        </div>
    );
};

export default SettingsPage;
