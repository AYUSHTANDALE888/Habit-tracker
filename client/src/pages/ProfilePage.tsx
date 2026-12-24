import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
    CheckCircle2,
    AlertCircle,
    PlusCircle,
    Flame,
    CheckCheck,
    Layers,
    Activity,
    TrendingUp,
    Lock,
    Eye,
    EyeOff,
    Pencil,
    Shield,
} from 'lucide-react';
import { format } from 'date-fns';
import { useAuth } from '../context/AuthContext';
import api, { extractApiError } from '../lib/api';
import { getUserInitials, parseDateOnlyLocal, toLocalDateString } from '../lib/dates';
import { alertVariants, collapseVariants, MOTION_DURATION, MOTION_EASE } from '../lib/motion';
import type { ProfileActivityResponse } from '../types';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { Button } from '../components/ui/Button';
import { MetricCard } from '../components/ui/MetricCard';
import { PageHeader } from '../components/ui/PageHeader';
import { Panel } from '../components/ui/Panel';
import { ErrorBanner, LoadingState } from '../components/ui/StateViews';
import { TextField } from '../components/ui/TextField';

const ProfilePage = () => {
    const { user, updateProfile, changePassword } = useAuth();

    // Activity & timeline state
    const [activity, setActivity] = useState<ProfileActivityResponse | null>(null);
    const [activityLoading, setActivityLoading] = useState(true);
    const [activityError, setActivityError] = useState('');

    // Avatar load fallback
    const [avatarFailed, setAvatarFailed] = useState(false);

    // Profile editing state
    const [isEditing, setIsEditing] = useState(false);
    const [fullNameInput, setFullNameInput] = useState(user?.fullName || '');
    const [savingProfile, setSavingProfile] = useState(false);
    const [profileStatus, setProfileStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const nameInputRef = useRef<HTMLInputElement>(null);
    const overviewSectionRef = useRef<HTMLDivElement>(null);

    // Password change state
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showCurrentPw, setShowCurrentPw] = useState(false);
    const [showNewPw, setShowNewPw] = useState(false);
    const [showConfirmPw, setShowConfirmPw] = useState(false);
    const [savingPassword, setSavingPassword] = useState(false);
    const [passwordStatus, setPasswordStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    const todayStr = toLocalDateString(new Date());

    const fetchProfileActivity = useCallback(async () => {
        try {
            setActivityError('');
            setActivityLoading(true);
            const res = await api.get<ProfileActivityResponse>(`/analytics/profile?today=${todayStr}`);
            setActivity(res.data);
        } catch (err) {
            setActivityError(extractApiError(err, 'Unable to load your HabitFlow activity.'));
        } finally {
            setActivityLoading(false);
        }
    }, [todayStr]);

    useEffect(() => {
        void fetchProfileActivity();
    }, [fetchProfileActivity]);

    useEffect(() => {
        setFullNameInput(user?.fullName || '');
    }, [user?.fullName]);

    useEffect(() => {
        setAvatarFailed(false);
    }, [user?.avatarUrl]);

    const openEditForm = () => {
        setProfileStatus(null);
        setFullNameInput(user?.fullName || '');
        setIsEditing(true);
        overviewSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        window.setTimeout(() => {
            nameInputRef.current?.focus();
        }, 120);
    };

    const handleSaveProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        setProfileStatus(null);

        const trimmed = fullNameInput.trim();
        if (!trimmed) {
            setProfileStatus({ type: 'error', text: 'Full name cannot be empty.' });
            return;
        }
        if (trimmed.length > 80) {
            setProfileStatus({ type: 'error', text: 'Full name must be 80 characters or fewer.' });
            return;
        }

        try {
            setSavingProfile(true);
            await updateProfile({ fullName: trimmed });
            setIsEditing(false);
            setProfileStatus({ type: 'success', text: 'Profile updated.' });
        } catch (err) {
            setProfileStatus({ type: 'error', text: extractApiError(err, 'Unable to update profile.') });
        } finally {
            setSavingProfile(false);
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

    const displayName = user?.fullName?.trim() || user?.email || 'Account';
    const previewName = isEditing ? fullNameInput.trim() || displayName : displayName;
    const previewInitials = getUserInitials(isEditing ? fullNameInput : user?.fullName, user?.email);
    const planLabel = user?.subscriptionTier === 'premium' ? 'Premium plan' : 'Free plan';
    const createdLabel = user?.createdAt ? format(new Date(user.createdAt), 'MMM d, yyyy') : 'Not available';
    const showAvatarImage = Boolean(user?.avatarUrl) && !avatarFailed;

    const summary = activity?.summary;
    const recentEvents = activity?.recentActivity ?? [];

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                eyebrow="ACCOUNT"
                title="My Profile"
                subtitle="Manage your personal information, account and HabitFlow activity."
            />

            {/* 1. Profile Overview */}
            <div ref={overviewSectionRef}>
                <Panel surface="card" padding="lg" className="flex flex-col gap-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-4 min-w-0">
                            <AnimatePresence mode="wait" initial={false}>
                                <motion.div
                                    key={showAvatarImage ? user?.avatarUrl : previewInitials}
                                    initial={{ opacity: 0.7, scale: 0.96 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ duration: 0.16, ease: 'easeOut' }}
                                    className="shrink-0"
                                >
                                    {showAvatarImage ? (
                                        <img
                                            src={user!.avatarUrl!}
                                            alt={previewName}
                                            onError={() => setAvatarFailed(true)}
                                            className="h-16 w-16 rounded-md border-[1.5px] border-border-token object-cover"
                                        />
                                    ) : (
                                        <div className="flex h-16 w-16 items-center justify-center rounded-md border-[1.5px] border-border-token bg-subtle font-mono text-lg font-bold text-main">
                                            {previewInitials}
                                        </div>
                                    )}
                                </motion.div>
                            </AnimatePresence>

                            <div className="flex flex-col gap-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <h2 className="font-display text-2xl font-bold text-main truncate">
                                        {previewName}
                                    </h2>
                                    <span className="inline-flex items-center rounded border border-border-token bg-subtle px-2 py-0.5 font-mono text-[11px] font-medium text-secondary">
                                        {planLabel}
                                    </span>
                                </div>
                                <p className="font-mono text-xs text-secondary truncate">{user?.email}</p>
                                {user?.createdAt && (
                                    <p className="font-mono text-[11px] text-muted">
                                        Member since {createdLabel}
                                    </p>
                                )}
                            </div>
                        </div>

                        <Button
                            variant={isEditing ? 'secondary' : 'primary'}
                            size="sm"
                            aria-expanded={isEditing}
                            onClick={() => {
                                if (isEditing) {
                                    setIsEditing(false);
                                    setFullNameInput(user?.fullName || '');
                                    setProfileStatus(null);
                                } else {
                                    openEditForm();
                                }
                            }}
                            className="self-start sm:self-auto"
                        >
                            {!isEditing && <Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
                            <span>{isEditing ? 'Close' : 'Edit profile'}</span>
                        </Button>
                    </div>

                    <AnimatePresence initial={false}>
                        {profileStatus && (
                            <motion.div
                                key="profile-status"
                                role="status"
                                variants={alertVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                className={
                                    profileStatus.type === 'success'
                                        ? 'rounded border-[1.5px] border-border-token bg-subtle px-4 py-2.5 flex items-center gap-2.5 text-main'
                                        : 'rounded border-[1.5px] border-danger bg-danger-bg px-4 py-2.5 flex items-center gap-2.5 text-danger-text'
                                }
                            >
                                {profileStatus.type === 'success' ? (
                                    <CheckCircle2 className="h-[18px] w-[18px] text-mint-text shrink-0" aria-hidden="true" />
                                ) : (
                                    <AlertCircle className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                                )}
                                <span className="text-sm font-medium">{profileStatus.text}</span>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    <AnimatePresence initial={false}>
                        {isEditing && (
                            <motion.div
                                key="profile-inline-editor"
                                variants={collapseVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                className="overflow-hidden"
                            >
                                <form
                                    onSubmit={handleSaveProfile}
                                    className="pt-5 border-t border-border-token flex flex-col gap-4"
                                >
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <TextField
                                            ref={nameInputRef}
                                            label="Full name"
                                            type="text"
                                            required
                                            maxLength={80}
                                            value={fullNameInput}
                                            onChange={(e) => setFullNameInput(e.target.value)}
                                            placeholder="Your display name"
                                        />

                                        <TextField
                                            label="Email address (read-only)"
                                            type="email"
                                            value={user?.email || ''}
                                            disabled
                                            className="opacity-70 cursor-not-allowed"
                                        />
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                        <p className="text-xs text-muted">
                                            Preview above updates live before saving.
                                        </p>
                                        <div className="flex items-center gap-2.5">
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                size="sm"
                                                disabled={savingProfile}
                                                onClick={() => {
                                                    setIsEditing(false);
                                                    setFullNameInput(user?.fullName || '');
                                                    setProfileStatus(null);
                                                }}
                                            >
                                                Cancel
                                            </Button>
                                            <Button type="submit" size="sm" loading={savingProfile}>
                                                {savingProfile ? 'Saving…' : 'Save changes'}
                                            </Button>
                                        </div>
                                    </div>
                                </form>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </Panel>
            </div>

            {/* 2. Personal Habit Statistics ("Your Activity") */}
            <section className="flex flex-col gap-3" aria-label="Your Activity">
                <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-semibold text-main">Your Activity</h2>
                    <span className="font-mono text-[11px] text-muted uppercase tracking-wider">ALL-TIME LEDGER</span>
                </div>

                <AnimatePresence initial={false}>
                    {activityError && (
                        <ErrorBanner key="profile-act-err" message={activityError} onRetry={fetchProfileActivity} />
                    )}
                </AnimatePresence>

                {activityLoading ? (
                    <LoadingState label="Loading your HabitFlow activity" />
                ) : summary ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                        <MetricCard
                            label="Habits created"
                            value={<AnimatedNumber value={summary.totalHabitsCreated} />}
                            icon={Layers}
                        />
                        <MetricCard
                            label="Active habits"
                            value={<AnimatedNumber value={summary.activeHabits} />}
                            icon={Activity}
                        />
                        <MetricCard
                            label="Total completions"
                            value={<AnimatedNumber value={summary.totalCompletions} />}
                            icon={CheckCheck}
                        />
                        <MetricCard
                            label="Best streak"
                            value={
                                <>
                                    <AnimatedNumber value={summary.bestRecordedStreak} />d
                                </>
                            }
                            icon={Flame}
                            accent="mint"
                        />
                        <MetricCard
                            label="Overall consistency"
                            value={<AnimatedNumber value={summary.overallConsistency} suffix="%" />}
                            icon={TrendingUp}
                            accent="teal"
                            progressRatio={summary.overallConsistency / 100}
                        />
                    </div>
                ) : null}
            </section>

            {/* 3. Recent Activity & 4. Personal Information */}
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                {/* Recent Activity Timeline */}
                <section className="lg:col-span-3 flex flex-col gap-3" aria-label="Recent Activity">
                    <div className="flex flex-col gap-0.5">
                        <h2 className="font-display text-xl font-semibold text-main">Recent Activity</h2>
                        <p className="text-xs text-muted">
                            Derived from your saved habit and completion records.
                        </p>
                    </div>

                    <Panel surface="card" padding="lg">
                        {activityLoading ? (
                            <div className="space-y-3">
                                {[0, 1, 2, 3].map((i) => (
                                    <div key={i} className="h-11 rounded bg-subtle opacity-75" />
                                ))}
                            </div>
                        ) : recentEvents.length === 0 ? (
                            <div className="py-8 text-center">
                                <p className="text-sm font-medium text-main">No recorded activity yet</p>
                                <p className="text-xs text-secondary mt-1">
                                    Create a habit or log a completion on your Dashboard to build your timeline.
                                </p>
                            </div>
                        ) : (
                            <ol className="relative border-l border-border-token ml-2.5 space-y-4">
                                {recentEvents.map((event, index) => {
                                    const isCompletion = event.type === 'habit_completed';
                                    const recordedAt = format(new Date(event.timestamp), 'MMM d, yyyy · h:mm a');
                                    const logDateLabel = format(parseDateOnlyLocal(event.date), 'MMM d');

                                    return (
                                        <motion.li
                                            key={event.id}
                                            initial={{ opacity: 0, y: 4 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{
                                                duration: MOTION_DURATION.checkbox,
                                                delay: Math.min(index * 0.02, 0.12),
                                                ease: MOTION_EASE.outSharp,
                                            }}
                                            className="pl-5 relative"
                                        >
                                            <span
                                                className="absolute -left-[9px] top-0.5 flex h-[17px] w-[17px] items-center justify-center rounded-full border border-border-token bg-card"
                                                aria-hidden="true"
                                            >
                                                {isCompletion ? (
                                                    <CheckCircle2 className="h-3 w-3 text-mint-text" />
                                                ) : (
                                                    <PlusCircle className="h-3 w-3 text-accent-text" />
                                                )}
                                            </span>

                                            <div className="flex flex-col gap-0.5 min-w-0">
                                                <p className="text-sm text-main leading-snug">
                                                    <span className="text-secondary">
                                                        {isCompletion ? 'Completed ' : 'Created habit '}
                                                    </span>
                                                    <Link
                                                        to={`/habits/${event.habitId}`}
                                                        className="font-semibold text-main hover:text-accent-text transition-colors duration-150"
                                                    >
                                                        {event.habitName}
                                                    </Link>
                                                </p>
                                                <p className="font-mono text-[11px] text-muted tabular-nums">
                                                    {recordedAt}
                                                    {isCompletion ? ` · For ${logDateLabel}` : ''}
                                                </p>
                                            </div>
                                        </motion.li>
                                    );
                                })}
                            </ol>
                        )}
                    </Panel>
                </section>

                {/* Personal Account Information */}
                <section className="lg:col-span-2 flex flex-col gap-3" aria-label="Personal Information">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="font-display text-xl font-semibold text-main">Personal Information</h2>
                    </div>

                    <Panel surface="card" padding="lg" className="flex flex-col gap-5">
                        <dl className="divide-y divide-border-token text-sm">
                            <div className="pb-3 flex flex-col gap-1">
                                <dt className="text-xs font-medium text-muted">Full name</dt>
                                <dd className="font-medium text-main break-words">
                                    {user?.fullName?.trim() || 'Not set'}
                                </dd>
                            </div>
                            <div className="py-3 flex flex-col gap-1">
                                <dt className="text-xs font-medium text-muted">Email address</dt>
                                <dd className="font-mono text-xs text-secondary break-all">{user?.email}</dd>
                            </div>
                            <div className="py-3 flex flex-col gap-1">
                                <dt className="text-xs font-medium text-muted">Account created</dt>
                                <dd className="font-mono text-xs text-secondary">{createdLabel}</dd>
                            </div>
                            <div className="pt-3 flex flex-col gap-1">
                                <dt className="text-xs font-medium text-muted">Subscription plan</dt>
                                <dd className="font-medium text-main">{planLabel}</dd>
                            </div>
                        </dl>

                        <Button variant="secondary" size="sm" onClick={openEditForm} className="w-full">
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit information</span>
                        </Button>
                    </Panel>
                </section>
            </div>

            {/* 5. Account Security */}
            <section className="flex flex-col gap-3" aria-label="Account Security">
                <div className="flex flex-col gap-0.5">
                    <h2 className="font-display text-xl font-semibold text-main">Account Security</h2>
                    <p className="text-xs sm:text-sm text-secondary">
                        Update your password to keep your HabitFlow ledger secure.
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
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <TextField
                                label="Current password"
                                type={showCurrentPw ? 'text' : 'password'}
                                autoComplete="current-password"
                                required
                                placeholder="Current password"
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                leadingIcon={<Lock className="h-4 w-4" />}
                                trailingAction={
                                    <button
                                        type="button"
                                        onClick={() => setShowCurrentPw((p) => !p)}
                                        aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                                        className="flex h-7 w-7 items-center justify-center rounded-sm text-muted hover:text-main cursor-pointer"
                                    >
                                        {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </button>
                                }
                            />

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
                                        className="flex h-7 w-7 items-center justify-center rounded-sm text-muted hover:text-main cursor-pointer"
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
                                        className="flex h-7 w-7 items-center justify-center rounded-sm text-muted hover:text-main cursor-pointer"
                                    >
                                        {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </button>
                                }
                            />
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-border-token">
                            <p className="inline-flex items-center gap-2 text-xs text-muted">
                                <Shield className="h-3.5 w-3.5 text-secondary shrink-0" aria-hidden="true" />
                                <span>Authenticated via httpOnly cookie session (7-day expiry).</span>
                            </p>
                            <Button type="submit" size="sm" loading={savingPassword} className="self-start sm:self-auto">
                                {savingPassword ? 'Updating password…' : 'Update password'}
                            </Button>
                        </div>
                    </form>
                </Panel>
            </section>
        </div>
    );
};

export default ProfilePage;
