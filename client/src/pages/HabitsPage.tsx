import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, BarChart2, Trash2, Pencil, Check, X, CheckCircle2 } from 'lucide-react';
import { format } from 'date-fns';
import clsx from 'clsx';
import api, { extractApiError } from '../lib/api';
import { toLocalDateString } from '../lib/dates';
import { alertVariants, collapseVariants, MOTION_DURATION, MOTION_EASE } from '../lib/motion';
import type { Habit, LedgerSummary } from '../types';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { Panel } from '../components/ui/Panel';
import { ConfirmDialog, EmptyState, ErrorBanner, LoadingState } from '../components/ui/StateViews';

const QUICK_TEMPLATES = [
    { name: 'Stretch 10 min', color: '#388186', icon: 'activity' },
    { name: 'No caffeine after 2pm', color: '#292929', icon: 'coffee' },
    { name: 'Walk 8,000 steps', color: '#A5E9E1', icon: 'footprints' },
];

const ACCENT_COLORS = [
    { name: 'Muted Teal', value: '#388186' },
    { name: 'Charcoal', value: '#292929' },
    { name: 'Soft Mint', value: '#A5E9E1' },
    { name: 'Deep Teal', value: '#2D6B70' },
    { name: 'Graphite', value: '#595959' },
];

const HabitsPage = () => {
    const [habits, setHabits] = useState<Habit[]>([]);
    const [streakById, setStreakById] = useState<Record<string, number>>({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [actionError, setActionError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const successTimerRef = useRef<number | null>(null);

    // Create form
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [createName, setCreateName] = useState('');
    const [createColor, setCreateColor] = useState(ACCENT_COLORS[0].value);
    const [savingCreate, setSavingCreate] = useState(false);
    const [creatingTemplate, setCreatingTemplate] = useState<string | null>(null);
    const createInputRef = useRef<HTMLInputElement>(null);

    // Inline edit
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingName, setEditingName] = useState('');
    const [savingEdit, setSavingEdit] = useState(false);

    // Delete confirm dialog
    const [habitToDelete, setHabitToDelete] = useState<Habit | null>(null);
    const [deleting, setDeleting] = useState(false);

    const todayStr = toLocalDateString(new Date());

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
        try {
            setError('');
            const [habitsRes, ledgerRes] = await Promise.all([
                api.get<Habit[]>('/habits'),
                api.get<LedgerSummary>(`/analytics/ledger?today=${todayStr}`),
            ]);
            setHabits(habitsRes.data);
            const map: Record<string, number> = {};
            for (const item of ledgerRes.data.habits) {
                map[item.habitId] = item.currentStreak;
            }
            setStreakById(map);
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
            setActionError('Habit name cannot be empty.');
            return;
        }

        try {
            setSavingCreate(true);
            setActionError('');
            await api.post('/habits', { name: trimmed, color: createColor });
            setCreateName('');
            setShowCreateForm(false);
            await fetchHabits();
            showSuccess(`Added "${trimmed}".`);
        } catch (err) {
            setActionError(extractApiError(err, 'Failed to create habit.'));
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
            await api.put(`/habits/${habitId}`, { name: trimmed });
            setEditingId(null);
            await fetchHabits();
            showSuccess('Habit updated.');
        } catch (err) {
            setActionError(extractApiError(err, 'Failed to update habit.'));
        } finally {
            setSavingEdit(false);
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
            await fetchHabits();
            showSuccess(`Deleted "${deletedName}".`);
        } catch (err) {
            setActionError(extractApiError(err, 'Failed to delete habit.'));
        } finally {
            setDeleting(false);
        }
    };

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                eyebrow={`CATALOG · ${habits.length} ACTIVE`}
                title="Manage habits"
                actions={
                    <Button
                        onClick={() => {
                            setActionError('');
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
                            <form onSubmit={handleCreateHabit} className="flex flex-col gap-4">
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
                                        onChange={(e) => setCreateName(e.target.value)}
                                        placeholder="e.g., Cold shower"
                                        className="w-full rounded border-[1.5px] border-border-token bg-page px-3.5 py-2 text-sm text-main placeholder:text-muted transition-[border-color,box-shadow,background-color] duration-150 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                                    />
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-4">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs text-secondary">Marker color:</span>
                                        <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Habit marker color">
                                            {ACCENT_COLORS.map((swatch) => (
                                                <button
                                                    key={swatch.value}
                                                    type="button"
                                                    role="radio"
                                                    aria-checked={createColor === swatch.value}
                                                    aria-label={swatch.name}
                                                    onClick={() => setCreateColor(swatch.value)}
                                                    className={clsx(
                                                        'h-5 w-5 rounded-full border-2 transition-transform duration-150 cursor-pointer',
                                                        createColor === swatch.value
                                                            ? 'border-main scale-110'
                                                            : 'border-border-token opacity-85 hover:opacity-100'
                                                    )}
                                                    style={{ backgroundColor: swatch.value }}
                                                />
                                            ))}
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2.5">
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            disabled={savingCreate}
                                            onClick={() => setShowCreateForm(false)}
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
                {successMsg && (
                    <motion.div
                        key="habits-success"
                        role="status"
                        variants={alertVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        className="rounded border-[1.5px] border-border-token bg-card px-4 py-2.5 flex items-center gap-2.5 text-main"
                    >
                        <CheckCircle2 className="h-[18px] w-[18px] text-mint-text shrink-0" aria-hidden="true" />
                        <span className="text-sm font-medium">{successMsg}</span>
                    </motion.div>
                )}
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
                        <AnimatedNumber value={habits.length} /> TOTAL
                    </span>
                </div>

                {loading ? (
                    <LoadingState label="Loading your habits" />
                ) : habits.length === 0 ? (
                    <EmptyState
                        title="No habits configured"
                        description="Create a custom habit above or pick one of the quick templates to get started."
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
                            {habits.map((habit) => {
                                const streak = streakById[habit.id] ?? 0;
                                const isEditing = editingId === habit.id;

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
                                                    className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
                                                >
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
                                                </form>
                                            ) : (
                                                <>
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <span
                                                            className="h-3 w-3 rounded-full shrink-0 border border-border-token"
                                                            style={{ backgroundColor: habit.color || '#388186' }}
                                                            aria-hidden="true"
                                                        />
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
                                                                <span>{habit.isActive ? 'Active' : 'Archived'}</span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-2 shrink-0">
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
                                                            onClick={() => setHabitToDelete(habit)}
                                                            aria-label={`Delete ${habit.name}`}
                                                            title={`Delete ${habit.name}`}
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

            <ConfirmDialog
                isOpen={habitToDelete !== null}
                title="Delete habit?"
                description={
                    habitToDelete
                        ? `Deleting "${habitToDelete.name}" permanently removes this habit and all of its completion history.`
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
