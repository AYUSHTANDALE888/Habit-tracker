import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

interface AnimatedNumberProps {
    value: number;
    durationMs?: number;
    suffix?: string;
}

/**
 * Counts smoothly between numeric updates without replaying on initial mount.
 */
export const AnimatedNumber = ({ value, durationMs = 220, suffix = '' }: AnimatedNumberProps) => {
    const prefersReducedMotion = useReducedMotion();
    const [displayValue, setDisplayValue] = useState(value);
    const prevValueRef = useRef(value);
    const rafRef = useRef<number | null>(null);

    useEffect(() => {
        if (prefersReducedMotion) {
            prevValueRef.current = value;
            return;
        }

        const startValue = prevValueRef.current;
        if (startValue === value) return;

        const startTime = performance.now();
        const delta = value - startValue;

        const tick = (now: number) => {
            const elapsed = now - startTime;
            const progress = Math.min(1, elapsed / durationMs);
            // Ease-out cubic
            const eased = 1 - Math.pow(1 - progress, 3);
            setDisplayValue(Math.round(startValue + delta * eased));

            if (progress < 1) {
                rafRef.current = requestAnimationFrame(tick);
            } else {
                prevValueRef.current = value;
                setDisplayValue(value);
            }
        };

        rafRef.current = requestAnimationFrame(tick);

        return () => {
            if (rafRef.current !== null) {
                cancelAnimationFrame(rafRef.current);
            }
            prevValueRef.current = value;
        };
    }, [value, durationMs, prefersReducedMotion]);

    return (
        <>
            {prefersReducedMotion ? value : displayValue}
            {suffix}
        </>
    );
};
