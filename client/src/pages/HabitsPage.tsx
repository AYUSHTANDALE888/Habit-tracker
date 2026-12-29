import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, BarChart2, Trash2, Pencil, Check, X, Archive, RotateCcw } from 'lucide-react';
import { format } from 'date-fns';
import clsx from 'clsx';
import api, { extractApiError } from '../lib/api';
import { HABIT_COLORS, HABIT_ICON_OPTIONS } from '../lib/colors';
import { getClientTzOffsetParam } from '../lib/dates';
import { alertVariants, collapseVariants, MOTION_DURATION, MOTION_EASE } from '../lib/motion';
import { getCachedValue, invalidateAllHabitCaches, setCachedValue } from '../lib/queryCache';
import { useTodayString } from '../lib/useToday';
import { usePageMeta } from '../lib/usePageMeta';
import type { Habit, LedgerSummary } from '../types';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { Button } from '../components/ui/Button';
import { ColorSwatchPicker } from '../components/ui/ColorSwatchPicker';
import { HabitIcon } from '../components/ui/HabitIcon';
import { PageHeader } from '../components/ui/PageHeader';
import { Panel } from '../components/ui/Panel';
import { ConfirmDialog, EmptyState, ErrorBanner, LoadingState } from '../components/ui/StateViews';
import { StatusBanner } from '../components/ui/StatusBanner';

const QUICK_TEMPLATES = [
    { name: 'Stretch 10 min', color: '#388186', icon: 'activity' },
    { name: 'No caffeine after 2pm', color: '#292929', icon: 'coffee' },
    { name: 'Walk 8,000 steps', color: '#A5E9E1', icon: 'footprints' },
];

const HabitsPage = () => {
    usePageMeta({
        title: 'HabitFlow | Manage Habits',
        description: 'Create, customize, archive, and manage your HabitFlow routines.',
        noIndex: true,
    });
    const todayStr = useTodayString();
    const allHabitsCacheKey = 'habits:all';

    const [habits, setHabits] = useState<Habit[]>(
        () => getCachedValue<Habit[]>(allHabitsCacheKey) ?? []
    );
    const [streakById, setStreakById] = useState<Record<string, number>>(
        () => getCachedValue<Record<string, number>>(`streaks:${todayStr}`) ?? {}
    );
    const [loading, setLoading] = useState(() => !getCachedValue(allHabitsCacheKey));
    const [error, setError] = useState('');
    const [actionError, setActionError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const successTimerRef = useRef<number | null>(null);

    // Create form
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [createName, setCreateName] = useState('');
    const [createColor, setCreateColor] = useState<string>(HABIT_COLORS[0].value);
    const [createIcon, setCreateIcon] = useState<string>('');
    const [createFormError, setCreateFormError] = useState('');
    const [savingCreate, setSavingCreate] = useState(false);
    const [creatingTemplate, setCreatingTemplate] = useState<string | null>(null);
    const createInputRef = useRef<HTMLInputElement>(null);

    // Inline edit
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingName, setEditingName] = useState('');
    const [editingColor, setEditingColor] = useState<string>(HABIT_COLORS[0].value);
    const [editingIcon, setEditingIcon] = useState<string>('');
    const [savingEdit, setSavingEdit] = useState(false);

    // Archive/Restore per-row loading
    const [archivingIds, setArchivingIds] = useState<Record<string, boolean>>({});

    // Delete confirm dialog
    const [habitToDelete, setHabitToDelete] = useState<Habit | null>(null);
    const [deleting, setDeleting] = useState(false);

    const invalidateAllData = invalidateAllHabitCaches;

    const showSuccess = (msg: string) => {
        if (successTimerRef.current !== null) {
            window.clearTimeout(successTimerRef.current);
        }
        setSuccessMsg(msg);
        successTimerRef.current = window.setTimeout(() => {
            setSuccessMsg('');
        }, 2500);
    };

    const fetchHabits = useCallback(async () => {
        const hasCache = Boolean(getCachedValue<Habit[]>('habits:all'));
        try {
            setError('');
            if (!hasCache) {
                setLoading(true);
            }
            const tzOffset = getClientTzOffsetParam();
            const [habitsRes, ledgerRes] = await Promise.all([
                api.get<Habit[]>('/habits?status=all'),
                api.get<LedgerSummary>(`/analytics/ledger?today=${todayStr}&tzOffset=${tzOffset}`),
            ]);
            setHabits(habitsRes.data);
            setCachedValue('habits:all', habitsRes.data);
            setCachedValue('habits:active', habitsRes.data.filter((h) => h.isActive));

            const map: Record<string, number> = {};
            for (const item of ledgerRes.data.habits) {
                map[item.habitId] = item.currentStreak;
            }
            setStreakById(map);
            setCachedValue(`streaks:${todayStr}`, map);
        } catch (err) {
            setError(extractApiError(err, 'Unable to load habits.'));
        } finally {
            setLoading(false);
        }
    }, [todayStr]);

    useEffect(() => {
        void fetchHabits();
    }, [fetchHabits]);

    useEffect(() => {
        return () => {
            if (successTimerRef.current !== null) {
                window.clearTimeout(successTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (showCreateForm) {
            createInputRef.current?.focus();
        }
    }, [showCreateForm]);

    const handleCreateHabit = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = createName.trim();
        if (!trimmed) {
            setCreateFormError('Habit name cannot be empty.');
            return;
        }

        try {
            setSavingCreate(true);
            setCreateFormError('');
            setActionError('');
            await api.post('/habits', {
                name: trimmed,
                color: createColor,
                ...(createIcon && { icon: createIcon }),
            });
            setCreateName('');
            setCreateIcon('');
            setShowCreateForm(false);
            invalidateAllData();
            await fetchHabits();
            showSuccess(`Added "${trimmed}".`);
        } catch (err) {
            setCreateFormError(extractApiError(err, 'Failed to create habit.'));
        } finally {
            setSavingCreate(false);
        }
    };

    const handleAddTemplate = async (template: (typeof QUICK_TEMPLATES)[number]) => {
        try {
            setCreatingTemplate(template.name);
            setActionError('');
            await api.post('/habits', {
                name: template.name,
                color: template.color,
                icon: template.icon,
            });
            invalidateAllData();
            await fetchHabits();
            showSuccess(`Added "${template.name}".`);
        } catch (err) {
            setActionError(extractApiError(err, `Failed to add "${template.name}".`));
        } finally {
            setCreatingTemplate(null);
        }
    };

    const startEditing = (habit: Habit) => {
        setEditingId(habit.id);
        setEditingName(habit.name);
        setEditingColor(habit.color || HABIT_COLORS[0].value);
        setEditingIcon(habit.icon || '');
        setActionError('');
    };

    const saveEdit = async (habitId: string) => {
        const trimmed = editingName.trim();
        if (!trimmed) {
            setActionError('Habit name cannot be empty.');
            return;
        }

        try {
            setSavingEdit(true);
            setActionError('');
            await api.put(`/habits/${habitId}`, {
                name: trimmed,
                color: editingColor,
                icon: editingIcon,
            });
            setEditingId(null);
            invalidateAllData();
            await fetchHabits();
            showSuccess('Habit updated.');
        } catch (err) {
            setActionError(extractApiError(err, 'Failed to update habit.'));
        } finally {
            setSavingEdit(false);
        }
    };

    const handleArchiveToggle = async (habit: Habit, nextActive: boolean) => {
        if (archivingIds[habit.id]) return;
        try {
            setArchivingIds((prev) => ({ ...prev, [habit.id]: true }));
            setActionError('');
            await api.put(`/habits/${habit.id}`, { isActive: nextActive });
            invalidateAllData();
            await fetchHabits();
            showSuccess(nextActive ? `Restored "${habit.name}".` : `Archived "${habit.name}".`);
        } catch (err) {
            setActionError(
                extractApiError(err, nextActive ? 'Failed to restore habit.' : 'Failed to archive habit.')
            );
        } finally {
            setArchivingIds((prev) => ({ ...prev, [habit.id]: false }));
        }
    };

    const confirmDelete = async () => {
        if (!habitToDelete) return;
        const deletedName = habitToDelete.name;
        try {
            setDeleting(true);
            setActionError('');
            await api.delete(`/habits/${habitToDelete.id}`);
            setHabitToDelete(null);
            invalidateAllData();
            await fetchHabits();
            showSuccess(`Deleted "${deletedName}".`);
        } catch (err) {
            setActionError(extractApiError(err, 'Failed to delete habit.'));
        } finally {
            setDeleting(false);
        }
    };

    const activeHabits = habits.filter((h) => h.isActive);
    const archivedHabits = habits.filter((h) => !h.isActive);

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                eyebrow={`CATALOG · ${activeHabits.length} ACTIVE`}
                title="Manage habits"
                actions={
                    <Button
                        onClick={() => {
                            setActionError('');
                            setCreateFormError('');
                            setShowCreateForm((prev) => !prev);
                        }}
                        aria-expanded={showCreateForm}
                    >
                        <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
                        <span>Create habit</span>
                    </Button>
                }
            />

            {/* Inline Create Form */}
            <AnimatePresence initial={false}>
                {showCreateForm && (
                    <motion.div
                        key="create-habit-panel"
                        variants={collapseVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        className="overflow-hidden"
                    >
                        <Panel surface="card" padding="md" className="border-accent">
                            <form onSubmit={handleCreateHabit} className="flex flex-col gap-4" noValidate>
                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="create-habit-name" className="text-xs font-medium text-secondary">
                                        Habit name
                                    </label>
                                    <input
                                        ref={createInputRef}
                                        id="create-habit-name"
                                        type="text"
                                        required
                                        maxLength={80}
                                        value={createName}
                                        onChange={(e) => {
                                            setCreateName(e.target.value);
                                            if (createFormError) setCreateFormError('');
                                        }}
                                        placeholder="e.g., Cold shower"
                                        aria-invalid={createFormError ? 'true' : undefined}
                                        className={clsx(
                                            'w-full rounded border-[1.5px] bg-page px-3.5 py-2 text-sm text-main placeholder:text-muted transition-[border-color,box-shadow,background-color] duration-150 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25',
                                            createFormError ? 'border-danger' : 'border-border-token'
                                        )}
                                    />
                                    <AnimatePresence initial={false}>
                                        {createFormError && (
                                            <motion.p
                                                key="habit-create-inline-error"
                                                variants={alertVariants}
                                                initial="initial"
                                                animate="animate"
                                                exit="exit"
                                                className="text-xs font-medium text-danger"
                                                role="alert"
                                            >
                                                {createFormError}
                                            </motion.p>
                                        )}
                                    </AnimatePresence>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-4">
                                    <div className="flex flex-wrap items-center gap-4">
                                        <div className="flex items-center gap-2.5">
                                            <span className="text-xs text-secondary">Marker color:</span>
                                            <ColorSwatchPicker
                                                value={createColor}
                                                onChange={setCreateColor}
                                                label="Habit marker color"
                                            />
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <label htmlFor="create-habit-icon" className="text-xs text-secondary">
                                                Icon:
                                            </label>
                                            <select
                                                id="create-habit-icon"
                                                value={createIcon}
                                                onChange={(e) => setCreateIcon(e.target.value)}
                                                className="rounded border-[1.5px] border-border-token bg-page px-2.5 py-1.5 text-xs text-main focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                                            >
                                                {HABIT_ICON_OPTIONS.map((opt) => (
                                                    <option key={opt.value || 'none'} value={opt.value}>
                                                        {opt.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2.5">
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            disabled={savingCreate}
                                            onClick={() => {
                                                setShowCreateForm(false);
                                                setCreateFormError('');
                                            }}
                                        >
                                            Cancel
                                        </Button>
                                        <Button type="submit" size="sm" loading={savingCreate}>
                                            {savingCreate ? 'Saving…' : 'Save habit'}
                                        </Button>
                                    </div>
                                </div>
                            </form>
                        </Panel>
                    </motion.div>
                )}
            </AnimatePresence>

            <AnimatePresence initial={false}>
                {error && <ErrorBanner key="habits-err" message={error} onRetry={fetchHabits} />}
                {actionError && <ErrorBanner key="habits-action-err" message={actionError} />}
                {successMsg && <StatusBanner key="habits-success" type="success" message={successMsg} compact />}
            </AnimatePresence>

            {/* Quick Templates Strip */}
            <section className="flex flex-col gap-3" aria-label="Quick templates">
                <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-semibold text-main">Quick templates</h2>
                    <span className="text-xs sm:text-sm text-muted">Click to add immediately</span>
                </div>
                <div className="flex flex-wrap gap-2.5">
                    {QUICK_TEMPLATES.map((template) => {
                        const isBusy = creatingTemplate === template.name;
                        return (
                            <Button
                                key={template.name}
                                variant="secondary"
                                size="sm"
                                loading={isBusy}
                                disabled={creatingTemplate !== null && !isBusy}
                                onClick={() => void handleAddTemplate(template)}
                            >
                                {!isBusy && <Plus className="h-4 w-4 text-accent-text" aria-hidden="true" />}
                                <span>{isBusy ? 'Adding…' : template.name}</span>
                            </Button>
                        );
                    })}
                </div>
            </section>

            {/* Active Habits Ledger */}
            <section className="flex flex-col gap-3" aria-label="Configured habits">
                <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-semibold text-main">Your habits</h2>
                    <span className="font-mono text-xs text-muted tabular-nums uppercase">
                        <AnimatedNumber value={activeHabits.length} /> ACTIVE
                    </span>
                </div>

                {loading ? (
                    <LoadingState label="Loading your habits" />
                ) : activeHabits.length === 0 ? (
                    <EmptyState
                        title="No active habits configured"
                        description="Create a custom habit above, restore an archived habit below, or pick a quick template."
                        action={
                            <Button onClick={() => setShowCreateForm(true)}>
                                <Plus className="h-4 w-4" aria-hidden="true" />
                                <span>Create habit</span>
                            </Button>
                        }
                    />
                ) : (
                    <Panel surface="card" padding="none" className="overflow-hidden">
                        <AnimatePresence initial={false}>
                            {activeHabits.map((habit) => {
                                const streak = streakById[habit.id] ?? 0;
                                const isEditing = editingId === habit.id;
                                const isArchiving = Boolean(archivingIds[habit.id]);

                                return (
                                    <motion.div
                                        key={habit.id}
                                        initial={{ opacity: 0, height: 0, y: 4 }}
                                        animate={{
                                            opacity: 1,
                                            height: 'auto',
                                            y: 0,
                                            transition: {
                                                height: { duration: MOTION_DURATION.checkbox, ease: MOTION_EASE.outSharp },
                                                opacity: { duration: MOTION_DURATION.checkbox, ease: MOTION_EASE.inOutCalm },
                                                y: { duration: MOTION_DURATION.checkbox, ease: MOTION_EASE.outSharp },
                                            },
                                        }}
                                        exit={{
                                            opacity: 0,
                                            height: 0,
                                            y: -4,
                                            transition: {
                                                height: { duration: 0.16, ease: MOTION_EASE.exit },
                                                opacity: { duration: 0.12, ease: MOTION_EASE.exit },
                                                y: { duration: 0.14, ease: MOTION_EASE.exit },
                                            },
                                        }}
                                        className="overflow-hidden border-b border-border-token last:border-b-0"
                                    >
                                        <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-elevated/35 transition-colors duration-150">
                                            {isEditing ? (
                                                <form
                                                    onSubmit={(e) => {
                                                        e.preventDefault();
                                                        void saveEdit(habit.id);
                                                    }}
                                                    className="flex-1 flex flex-col gap-3"
                                                >
                                                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                                                        <label htmlFor={`edit-habit-${habit.id}`} className="sr-only">
                                                            Edit habit name
                                                        </label>
                                                        <input
                                                            id={`edit-habit-${habit.id}`}
                                                            type="text"
                                                            value={editingName}
                                                            maxLength={80}
                                                            autoFocus
                                                            onChange={(e) => setEditingName(e.target.value)}
                                                            className="flex-1 rounded border-[1.5px] border-accent bg-page px-3 py-1.5 text-sm text-main transition-[border-color,box-shadow] duration-150 focus:outline-none focus:ring-2 focus:ring-accent/25"
                                                        />
                                                        <div className="flex items-center gap-2">
                                                            <Button type="submit" size="sm" loading={savingEdit}>
                                                                {!savingEdit && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                                                                <span>{savingEdit ? 'Saving…' : 'Save'}</span>
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                size="sm"
                                                                disabled={savingEdit}
                                                                onClick={() => setEditingId(null)}
                                                            >
                                                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                                                                <span>Cancel</span>
                                                            </Button>
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-4">
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-xs text-secondary">Color:</span>
                                                            <ColorSwatchPicker
                                                                value={editingColor}
                                                                onChange={setEditingColor}
                                                                label={`Color for ${habit.name}`}
                                                            />
                                                        </div>

                                                        <div className="flex items-center gap-2">
                                                            <label htmlFor={`edit-icon-${habit.id}`} className="text-xs text-secondary">
                                                                Icon:
                                                            </label>
                                                            <select
                                                                id={`edit-icon-${habit.id}`}
                                                                value={editingIcon}
                                                                onChange={(e) => setEditingIcon(e.target.value)}
                                                                className="rounded border-[1.5px] border-border-token bg-page px-2.5 py-1 text-xs text-main focus:border-accent focus:outline-none"
                                                            >
                                                                {HABIT_ICON_OPTIONS.map((opt) => (
                                                                    <option key={opt.value || 'none'} value={opt.value}>
                                                                        {opt.label}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                    </div>
                                                </form>
                                            ) : (
                                                <>
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <span
                                                            className="h-3 w-3 rounded-full shrink-0 border border-border-token"
                                                            style={{ backgroundColor: habit.color || '#388186' }}
                                                            aria-hidden="true"
                                                        />
                                                        <HabitIcon icon={habit.icon} className="h-4 w-4 text-secondary shrink-0" />
                                                        <div className="flex flex-col gap-0.5 min-w-0">
                                                            <span className="text-base font-semibold text-main truncate">
                                                                {habit.name}
                                                            </span>
                                                            <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs text-muted tabular-nums">
                                                                <span>Added {format(new Date(habit.createdAt), 'MMM d, yyyy')}</span>
                                                                <span aria-hidden="true">·</span>
                                                                <span className={streak > 0 ? 'text-mint-text font-semibold' : 'text-muted'}>
                                                                    {streak}d streak
                                                                </span>
                                                                <span aria-hidden="true">·</span>
                                                                <span>Active</span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                                                        <Link
                                                            to={`/habits/${habit.id}`}
                                                            className="inline-flex items-center gap-1.5 rounded border-[1.5px] border-b-[3px] border-border-token bg-subtle px-3 py-1.5 text-xs font-semibold text-main hover:border-accent/70 hover:bg-elevated active:translate-y-[1px] active:border-b-[1.5px] transition-[background-color,border-color,transform] duration-150 active:duration-100"
                                                        >
                                                            <BarChart2 className="h-4 w-4 text-secondary" aria-hidden="true" />
                                                            <span>Analytics</span>
                                                        </Link>
                                                        <button
                                                            type="button"
                                                            onClick={() => startEditing(habit)}
                                                            aria-label={`Edit ${habit.name}`}
                                                            title={`Edit ${habit.name}`}
                                                            className="inline-flex h-9 w-9 items-center justify-center rounded border-[1.5px] border-border-token bg-subtle text-secondary hover:border-accent/70 hover:bg-elevated hover:text-main active:translate-y-[1px] transition-[background-color,border-color,color,transform] duration-150 active:duration-100 cursor-pointer"
                                                        >
                                                            <Pencil className="h-4 w-4" aria-hidden="true" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={isArchiving}
                                                            onClick={() => void handleArchiveToggle(habit, false)}
                                                            aria-label={`Archive ${habit.name}`}
                                                            title={`Archive ${habit.name} (preserves history)`}
                                                            className="inline-flex h-9 w-9 items-center justify-center rounded border-[1.5px] border-border-token bg-subtle text-secondary hover:border-accent/70 hover:bg-elevated hover:text-main active:translate-y-[1px] transition-[background-color,border-color,color,transform] duration-150 active:duration-100 cursor-pointer disabled:opacity-50"
                                                        >
                                                            <Archive className="h-4 w-4" aria-hidden="true" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setHabitToDelete(habit)}
                                                            aria-label={`Delete ${habit.name}`}
                                                            title={`Delete ${habit.name} permanently`}
                                                            className="inline-flex h-9 w-9 items-center justify-center rounded border-[1.5px] border-border-token bg-subtle text-secondary hover:border-danger hover:bg-danger-bg hover:text-danger-text active:translate-y-[1px] transition-[background-color,border-color,color,transform] duration-150 active:duration-100 cursor-pointer"
                                                        >
                                                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                                                        </button>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </AnimatePresence>
                    </Panel>
                )}
            </section>

            {/* Archived Habits Section */}
            {!loading && archivedHabits.length > 0 && (
                <section className="flex flex-col gap-3" aria-label="Archived habits">
                    <div className="flex items-center justify-between">
                        <div className="flex flex-col gap-0.5">
                            <h2 className="font-display text-xl font-semibold text-main">Archived habits</h2>
                            <p className="text-xs text-muted">
                                Completion history is preserved. Restore a habit to track it on your Dashboard again.
                            </p>
                        </div>
                        <span className="font-mono text-xs text-muted tabular-nums uppercase">
                            <AnimatedNumber value={archivedHabits.length} /> ARCHIVED
                        </span>
                    </div>

                    <Panel surface="subtle" padding="none" className="overflow-hidden">
                        <AnimatePresence initial={false}>
                            {archivedHabits.map((habit) => {
                                const isRestoring = Boolean(archivingIds[habit.id]);
                                return (
                                    <motion.div
                                        key={habit.id}
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        exit={{ opacity: 0 }}
                                        className="border-b border-border-token last:border-b-0 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <span
                                                className="h-3 w-3 rounded-full shrink-0 border border-border-token opacity-70"
                                                style={{ backgroundColor: habit.color || '#388186' }}
                                                aria-hidden="true"
                                            />
                                            <HabitIcon icon={habit.icon} className="h-4 w-4 text-muted shrink-0" />
                                            <div className="flex flex-col gap-0.5 min-w-0">
                                                <span className="text-sm font-semibold text-secondary truncate">
                                                    {habit.name}
                                                </span>
                                                <span className="font-mono text-xs text-muted">
                                                    Added {format(new Date(habit.createdAt), 'MMM d, yyyy')} · Archived
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                                            <Link
                                                to={`/habits/${habit.id}`}
                                                className="inline-flex items-center gap-1.5 rounded border-[1.5px] border-border-token bg-card px-3 py-1.5 text-xs font-semibold text-secondary hover:text-main hover:border-accent/70 transition-colors duration-150"
                                            >
                                                <BarChart2 className="h-3.5 w-3.5" aria-hidden="true" />
                                                <span>Analytics</span>
                                            </Link>
                                            <Button
                                                variant="secondary"
                                                size="sm"
                                                loading={isRestoring}
                                                onClick={() => void handleArchiveToggle(habit, true)}
                                            >
                                                {!isRestoring && <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
                                                <span>{isRestoring ? 'Restoring…' : 'Restore'}</span>
                                            </Button>
                                            <button
                                                type="button"
                                                onClick={() => setHabitToDelete(habit)}
                                                aria-label={`Delete ${habit.name}`}
                                                title={`Delete ${habit.name} permanently`}
                                                className="inline-flex h-9 w-9 items-center justify-center rounded border-[1.5px] border-border-token bg-card text-secondary hover:border-danger hover:bg-danger-bg hover:text-danger-text transition-colors duration-150 cursor-pointer"
                                            >
                                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                                            </button>
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </AnimatePresence>
                    </Panel>
                </section>
            )}

            <ConfirmDialog
                isOpen={habitToDelete !== null}
                title="Delete habit?"
                description={
                    habitToDelete
                        ? `Deleting "${habitToDelete.name}" permanently removes this habit and all of its completion history. Archive it instead to keep your historical records.`
                        : ''
                }
                confirmLabel="Delete habit"
                loading={deleting}
                onConfirm={() => void confirmDelete()}
                onCancel={() => setHabitToDelete(null)}
            />
        </div>
    );
};

export default HabitsPage;
