const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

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
 * Returns the server's local calendar date formatted as YYYY-MM-DD.
 */
export function getLocalTodayString(now: Date = new Date()): string {
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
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
 * Counts inclusive calendar days from startStr to endStr.
 */
export function diffCalendarDaysInclusive(startStr: string, endStr: string): number {
    const startMs = parseDateOnlyUTC(startStr).getTime();
    const endMs = parseDateOnlyUTC(endStr).getTime();
    return Math.floor((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1;
}

/**
 * Computes current active streak (ending today or yesterday) and longest historical streak
 * from an unsorted list of YYYY-MM-DD completion strings.
 */
export function computeStreaksFromDateStrings(
    dateStrings: string[],
    todayStr: string
): { currentStreak: number; longestStreak: number } {
    if (dateStrings.length === 0) {
        return { currentStreak: 0, longestStreak: 0 };
    }

    const uniqueSortedAsc = Array.from(new Set(dateStrings)).sort();
    const uniqueSet = new Set(uniqueSortedAsc);

    // Longest streak across all recorded dates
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
