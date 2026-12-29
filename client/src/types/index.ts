export interface User {
    id: string;
    email: string;
    fullName: string | null;
    avatarUrl: string | null;
    subscriptionTier: 'free' | 'premium';
    createdAt?: string;
}

export interface Habit {
    id: string;
    userId?: string;
    name: string;
    icon?: string | null;
    color?: string | null;
    isActive: boolean;
    createdAt: string;
}

export interface DayCompletionPoint {
    date: string;
    completed: boolean;
}

export interface HabitLedgerItem {
    habitId: string;
    completedToday: boolean;
    currentStreak: number;
    longestStreak: number;
    last7Days: DayCompletionPoint[];
}

export interface LedgerSummary {
    today: string;
    activeHabits: number;
    completedToday: number;
    bestActiveStreak: number;
    sevenDayConsistency: number;
    habits: HabitLedgerItem[];
}

export interface ToggleCompletionResponse {
    completed: boolean;
    date: string;
    habitSummary?: HabitLedgerItem;
}

export interface HabitStats {
    totalCompletions: number;
    currentStreak: number;
    longestStreak: number;
    successRate: number;
}

export interface DailyActivityPoint {
    date: string;
    count: number;
}

export interface RangeConsistencyMetrics {
    completions: number;
    possible: number;
    consistency: number;
}

export interface AnalyticsOverview {
    today: string;
    activeHabits: number;
    totalCompletions: number;
    allTimeCompletions?: number;
    focusScore: number;
    rangeMetrics?: {
        7: RangeConsistencyMetrics;
        14: RangeConsistencyMetrics;
        30: RangeConsistencyMetrics;
    };
    recentActivity: DailyActivityPoint[];
    heatmapData: Record<string, number>;
}

export interface WeeklyCompletion {
    habitId: string;
    date: string;
}

export interface HabitCohort {
    cohort: string;
    size: number;
    retention: number[];
}

export interface CohortRetentionResponse {
    monthlyCohorts: HabitCohort[];
    weeklyCohorts: HabitCohort[];
}

export interface UserDataExport {
    exportedAt: string;
    user: User;
    habits: Habit[];
    completions: Array<{
        id: string;
        habitId: string;
        date: string;
        completedAt: string;
    }>;
}

export interface ProfileActivityEvent {
    id: string;
    type: 'habit_completed' | 'habit_created';
    habitId: string;
    habitName: string;
    timestamp: string;
    date: string;
}

export interface ProfileActivityResponse {
    summary: {
        totalHabitsCreated: number;
        activeHabits: number;
        totalCompletions: number;
        bestRecordedStreak: number;
        overallConsistency: number;
    };
    recentActivity: ProfileActivityEvent[];
}
