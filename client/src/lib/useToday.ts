import { useEffect, useState } from 'react';
import { toLocalDateString } from './dates';

/**
 * Tracks the local calendar day (YYYY-MM-DD) and automatically refreshes
 * right after midnight or when the browser tab regains visibility.
 */
export function useTodayString(): string {
    const [todayStr, setTodayStr] = useState(() => toLocalDateString(new Date()));

    useEffect(() => {
        const syncIfChanged = () => {
            const current = toLocalDateString(new Date());
            setTodayStr((prev) => (prev === current ? prev : current));
        };

        let timerId: number | null = null;

        const scheduleNextMidnight = () => {
            const now = new Date();
            const nextMidnight = new Date(
                now.getFullYear(),
                now.getMonth(),
                now.getDate() + 1,
                0,
                0,
                1,
                0
            );
            const delayMs = Math.max(1000, nextMidnight.getTime() - now.getTime());
            timerId = window.setTimeout(() => {
                syncIfChanged();
                scheduleNextMidnight();
            }, delayMs);
        };

        scheduleNextMidnight();

        const handleVisibility = () => {
            if (document.visibilityState === 'visible') {
                syncIfChanged();
            }
        };

        document.addEventListener('visibilitychange', handleVisibility);
        window.addEventListener('focus', syncIfChanged);

        return () => {
            if (timerId !== null) {
                window.clearTimeout(timerId);
            }
            document.removeEventListener('visibilitychange', handleVisibility);
            window.removeEventListener('focus', syncIfChanged);
        };
    }, []);

    return todayStr;
}
