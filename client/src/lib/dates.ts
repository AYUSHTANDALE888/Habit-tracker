import { addDays, format, startOfWeek } from 'date-fns';

export function toLocalDateString(date: Date = new Date()): string {
    return format(date, 'yyyy-MM-dd');
}

export function getClientTzOffsetParam(): number {
    return new Date().getTimezoneOffset();
}

/**
 * Normalizes either YYYY-MM-DD or an ISO timestamp (YYYY-MM-DDT...) to YYYY-MM-DD without shifting days.
 */
export function normalizeDateOnly(value: string): string {
    return value.slice(0, 10);
}

/**
 * Parses a YYYY-MM-DD string as a local calendar Date at noon so display formatting never shifts a day.
 */
export function parseDateOnlyLocal(dateStr: string): Date {
    const clean = normalizeDateOnly(dateStr);
    const [year, month, day] = clean.split('-').map(Number);
    return new Date(year, month - 1, day, 12, 0, 0);
}

export interface WeekDayInfo {
    date: Date;
    dateStr: string;
    shortDay: string;
    dayNum: string;
    isToday: boolean;
}

export function getWeekDaysMondayToSunday(
    referenceDate: Date = new Date(),
    todayStr: string = toLocalDateString(new Date())
): WeekDayInfo[] {
    const monday = startOfWeek(referenceDate, { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, idx) => {
        const d = addDays(monday, idx);
        const dateStr = toLocalDateString(d);
        return {
            date: d,
            dateStr,
            shortDay: format(d, 'EEE').toUpperCase(),
            dayNum: format(d, 'd'),
            isToday: dateStr === todayStr,
        };
    });
}

export function getShiftedWeekReferenceDate(baseDate: Date, deltaWeeks: number): Date {
    return addDays(baseDate, deltaWeeks * 7);
}

export function formatWeekRangeLabel(days: WeekDayInfo[]): string {
    if (days.length === 0) return '';
    const first = days[0].date;
    const last = days[days.length - 1].date;
    return `${format(first, 'MMM d').toUpperCase()} – ${format(last, 'MMM d').toUpperCase()}`;
}

export function formatHeaderDateLabel(date: Date = new Date()): string {
    return `${format(date, 'EEE').toUpperCase()} · ${format(date, 'MMM d').toUpperCase()}`;
}

export function getUserInitials(fullName?: string | null, email?: string | null): string {
    const source = (fullName || '').trim();
    if (source) {
        const parts = source.split(/\s+/).filter(Boolean);
        if (parts.length >= 2) {
            return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
        }
        return source.slice(0, 2).toUpperCase();
    }
    if (email) {
        return email.slice(0, 2).toUpperCase();
    }
    return 'HF';
}
