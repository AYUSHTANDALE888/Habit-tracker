const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

/**
 * Validates that a string is a real YYYY-MM-DD calendar date.
 */
export function isValidDateOnly(value: string): boolean {
    if (!DATE_ONLY_REGEX.test(value)) {
        return false;
    }

    const [year, month, day] = value.split('-').map(Number);
    const utc = new Date(Date.UTC(year, month - 1, day));
    return (
        utc.getUTCFullYear() === year &&
        utc.getUTCMonth() === month - 1 &&
        utc.getUTCDate() === day
    );
}

/**
 * Parses a YYYY-MM-DD string as UTC midnight so date-only comparisons never shift across timezones.
 */
export function parseDateOnlyUTC(dateStr: string): Date {
    if (!isValidDateOnly(dateStr)) {
        throw new Error(`Invalid YYYY-MM-DD date: ${dateStr}`);
    }
    return new Date(`${dateStr}T00:00:00.000Z`);
}

/**
 * Extracts the UTC YYYY-MM-DD date string from a Date stored at UTC midnight.
 */
export function toDateOnlyString(date: Date): string {
    return date.toISOString().slice(0, 10);
}

/**
 * Converts a timestamp instant into the caller's local calendar YYYY-MM-DD string
 * using Date.prototype.getTimezoneOffset() minutes (UTC - local).
 */
export function toClientDateOnlyString(date: Date, tzOffsetMinutes?: number): string {
    if (tzOffsetMinutes === undefined || !Number.isFinite(tzOffsetMinutes)) {
        return toDateOnlyString(date);
    }
    const shifted = new Date(date.getTime() - tzOffsetMinutes * 60_000);
    return shifted.toISOString().slice(0, 10);
}

/**
 * Parses an optional timezone offset query param (?tzOffset=-330) matching JS getTimezoneOffset().
 */
export function parseTzOffsetParam(raw: unknown): number | undefined | null {
    if (raw === undefined) {
        return undefined;
    }
    if (typeof raw !== 'string' || raw.trim() === '') {
        return null;
    }
    const num = Number(raw);
    if (!Number.isInteger(num) || num < -840 || num > 840) {
        return null;
    }
    return num;
}

/**
 * Returns the server's local calendar date formatted as YYYY-MM-DD.
 */
export function getLocalTodayString(now: Date = new Date()): string {
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/**
 * Returns the current UTC calendar date formatted as YYYY-MM-DD.
 */
export function getUTCTodayString(now: Date = new Date()): string {
    return now.toISOString().slice(0, 10);
}

/**
 * Adds a signed integer number of calendar days to a YYYY-MM-DD string using UTC calendar math.
 */
export function addDaysDateOnly(dateStr: string, deltaDays: number): string {
    const date = parseDateOnlyUTC(dateStr);
    date.setUTCDate(date.getUTCDate() + deltaDays);
    return toDateOnlyString(date);
}

/**
 * Returns the Monday (YYYY-MM-DD) of the Monday-Sunday week containing dateStr.
 */
export function getMondayOfWeekDateOnly(dateStr: string): string {
    const date = parseDateOnlyUTC(dateStr);
    const dayOfWeek = date.getUTCDay(); // 0 = Sun, 1 = Mon, ... 6 = Sat
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    date.setUTCDate(date.getUTCDate() + diffToMonday);
    return toDateOnlyString(date);
}

/**
 * Returns the 1st of the month (YYYY-MM-DD) containing dateStr.
 */
export function getStartOfMonthDateOnly(dateStr: string): string {
    return `${dateStr.slice(0, 7)}-01`;
}

/**
 * Returns Jan 1 (YYYY-MM-DD) of the year containing dateStr.
 */
export function getStartOfYearDateOnly(dateStr: string): string {
    return `${dateStr.slice(0, 4)}-01-01`;
}

/**
 * Returns an integer month index (year * 12 + zeroBasedMonth) for exact calendar month arithmetic.
 */
export function getMonthIndex(dateStr: string): number {
    const [year, month] = dateStr.split('-').map(Number);
    return year * 12 + (month - 1);
}

/**
 * Formats a YYYY-MM-DD date string as "MMM yyyy" using pure UTC components.
 */
export function formatMonthYearUTC(dateStr: string): string {
    const [year, month] = dateStr.split('-').map(Number);
    return `${SHORT_MONTHS[month - 1]} ${year}`;
}

/**
 * Formats a Monday YYYY-MM-DD date string as "Week W (MMM d)" using pure UTC Monday-week arithmetic.
 */
export function formatWeekCohortLabelUTC(mondayStr: string): string {
    const date = parseDateOnlyUTC(mondayStr);
    const yearStart = parseDateOnlyUTC(`${mondayStr.slice(0, 4)}-01-01`);
    const daysSinceJan1 = Math.floor((date.getTime() - yearStart.getTime()) / (1000 * 60 * 60 * 24));
    const weekNumber = Math.max(1, Math.floor(daysSinceJan1 / 7) + 1);
    const monthLabel = SHORT_MONTHS[date.getUTCMonth()];
    const dayNum = date.getUTCDate();
    return `Week ${weekNumber} (${monthLabel} ${dayNum})`;
}

/**
 * Counts inclusive calendar days from startStr to endStr.
 */
export function diffCalendarDaysInclusive(startStr: string, endStr: string): number {
    const startMs = parseDateOnlyUTC(startStr).getTime();
    const endMs = parseDateOnlyUTC(endStr).getTime();
    return Math.floor((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1;
}

/**
 * Computes current active streak (ending today or yesterday) and longest historical streak
 * from an unsorted list of YYYY-MM-DD completion strings, ignoring any dates beyond todayStr.
 */
export function computeStreaksFromDateStrings(
    dateStrings: string[],
    todayStr: string
): { currentStreak: number; longestStreak: number } {
    const bounded = dateStrings.filter((d) => d <= todayStr);
    if (bounded.length === 0) {
        return { currentStreak: 0, longestStreak: 0 };
    }

    const uniqueSortedAsc = Array.from(new Set(bounded)).sort();
    const uniqueSet = new Set(uniqueSortedAsc);

    // Longest streak across all recorded dates up to todayStr
    let longestStreak = 0;
    let run = 0;
    let prevDate: string | null = null;

    for (const dateStr of uniqueSortedAsc) {
        if (prevDate && addDaysDateOnly(prevDate, 1) === dateStr) {
            run += 1;
        } else {
            run = 1;
        }
        if (run > longestStreak) {
            longestStreak = run;
        }
        prevDate = dateStr;
    }

    // Current active streak (must include today or yesterday)
    const yesterdayStr = addDaysDateOnly(todayStr, -1);
    let anchor: string | null = null;
    if (uniqueSet.has(todayStr)) {
        anchor = todayStr;
    } else if (uniqueSet.has(yesterdayStr)) {
        anchor = yesterdayStr;
    }

    let currentStreak = 0;
    while (anchor && uniqueSet.has(anchor)) {
        currentStreak += 1;
        anchor = addDaysDateOnly(anchor, -1);
    }

    return { currentStreak, longestStreak };
}
