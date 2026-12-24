import { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, LogOut, CheckCircle2, AlertCircle, Moon, Sun } from 'lucide-react';
import { format } from 'date-fns';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import api, { extractApiError } from '../lib/api';
import { getUserInitials, toLocalDateString } from '../lib/dates';
import { alertVariants, collapseVariants } from '../lib/motion';
import type { UserDataExport } from '../types';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { Panel } from '../components/ui/Panel';
import { TextField } from '../components/ui/TextField';

const SettingsPage = () => {
    const { user, logout, updateProfile } = useAuth();
    const { isDarkMode, toggleTheme } = useTheme();

    const [isEditing, setIsEditing] = useState(false);
    const [fullName, setFullName] = useState(user?.fullName || '');
    const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
    const [savingProfile, setSavingProfile] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    useEffect(() => {
        setFullName(user?.fullName || '');
        setAvatarUrl(user?.avatarUrl || '');
    }, [user?.fullName, user?.avatarUrl]);

    const handleSaveProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        setStatus(null);

        const trimmedName = fullName.trim();
        if (!trimmedName) {
            setStatus({ type: 'error', text: 'Full name cannot be empty.' });
            return;
        }

        try {
            setSavingProfile(true);
            await updateProfile({
                fullName: trimmedName,
                avatarUrl: avatarUrl.trim(),
            });
            setIsEditing(false);
            setStatus({ type: 'success', text: 'Profile updated.' });
        } catch (err) {
            setStatus({ type: 'error', text: extractApiError(err, 'Unable to update profile.') });
        } finally {
            setSavingProfile(false);
        }
    };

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

    const initials = getUserInitials(user?.fullName, user?.email);
    const displayName = user?.fullName?.trim() || user?.email || 'Account';
    const memberSince = user?.createdAt ? format(new Date(user.createdAt), 'MMM yyyy') : null;

    return (
        <div className="mx-auto max-w-[760px] flex flex-col gap-8">
            <PageHeader eyebrow="ACCOUNT & PREFERENCES" title="Settings" />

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

            {/* Profile Panel */}
            <Panel surface="card" padding="lg" className="flex flex-col gap-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                        {user?.avatarUrl ? (
                            <img
                                src={user.avatarUrl}
                                alt={displayName}
                                className="h-12 w-12 shrink-0 rounded border-[1.5px] border-border-token object-cover"
                            />
                        ) : (
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border-[1.5px] border-border-token bg-subtle font-mono text-sm font-bold text-main">
                                {initials}
                            </div>
                        )}
                        <div className="flex flex-col min-w-0">
                            <h2 className="font-display text-xl font-semibold text-main truncate">
                                {displayName}
                            </h2>
                            <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted">
                                <span className="truncate">{user?.email}</span>
                                {memberSince && (
                                    <>
                                        <span aria-hidden="true">·</span>
                                        <span>Member since {memberSince}</span>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    <Button
                        variant="secondary"
                        size="sm"
                        aria-expanded={isEditing}
                        onClick={() => {
                            setStatus(null);
                            setIsEditing((prev) => !prev);
                        }}
                    >
                        {isEditing ? 'Close' : 'Edit profile'}
                    </Button>
                </div>

                <AnimatePresence initial={false}>
                    {isEditing && (
                        <motion.div
                            key="profile-edit-form"
                            variants={collapseVariants}
                            initial="initial"
                            animate="animate"
                            exit="exit"
                            className="overflow-hidden"
                        >
                            <form
                                onSubmit={handleSaveProfile}
                                className="pt-4 border-t border-border-token flex flex-col gap-4"
                            >
                                <TextField
                                    label="Full name"
                                    type="text"
                                    required
                                    maxLength={80}
                                    value={fullName}
                                    onChange={(e) => setFullName(e.target.value)}
                                    placeholder="Your display name"
                                />

                                <TextField
                                    label="Avatar URL (optional)"
                                    type="url"
                                    value={avatarUrl}
                                    onChange={(e) => setAvatarUrl(e.target.value)}
                                    placeholder="https://example.com/avatar.jpg"
                                />

                                <div className="flex items-center justify-end gap-2.5">
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        size="sm"
                                        disabled={savingProfile}
                                        onClick={() => {
                                            setIsEditing(false);
                                            setFullName(user?.fullName || '');
                                            setAvatarUrl(user?.avatarUrl || '');
                                        }}
                                    >
                                        Cancel
                                    </Button>
                                    <Button type="submit" size="sm" loading={savingProfile}>
                                        {savingProfile ? 'Saving…' : 'Save changes'}
                                    </Button>
                                </div>
                            </form>
                        </motion.div>
                    )}
                </AnimatePresence>
            </Panel>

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
                            Download a JSON copy of your profile, habits, and completion history.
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
