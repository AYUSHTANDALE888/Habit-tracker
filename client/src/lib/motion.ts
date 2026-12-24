import type { Transition, Variants } from 'framer-motion';

/**
 * Centralized motion timing and easing tokens for HabitFlow.
 */
export const MOTION_DURATION = {
    press: 0.1,
    hover: 0.15,
    checkbox: 0.18,
    dialog: 0.2,
    nav: 0.22,
    page: 0.22,
    chartMs: 320,
} as const;

export const MOTION_EASE = {
    outSharp: [0.22, 1, 0.36, 1] as const,
    inOutCalm: [0.4, 0, 0.2, 1] as const,
    exit: [0.3, 0, 1, 1] as const,
} as const;

export const NAV_PILL_TRANSITION: Transition = {
    duration: MOTION_DURATION.nav,
    ease: MOTION_EASE.inOutCalm,
};

export const PAGE_TRANSITION: Transition = {
    duration: MOTION_DURATION.page,
    ease: MOTION_EASE.outSharp,
};

export const pageVariants: Variants = {
    initial: { opacity: 0, y: 8 },
    animate: {
        opacity: 1,
        y: 0,
        transition: PAGE_TRANSITION,
    },
};

export const dialogBackdropVariants: Variants = {
    initial: { opacity: 0 },
    animate: {
        opacity: 1,
        transition: { duration: MOTION_DURATION.dialog, ease: MOTION_EASE.inOutCalm },
    },
    exit: {
        opacity: 0,
        transition: { duration: 0.15, ease: MOTION_EASE.exit },
    },
};

export const dialogPanelVariants: Variants = {
    initial: { opacity: 0, y: 8, scale: 0.985 },
    animate: {
        opacity: 1,
        y: 0,
        scale: 1,
        transition: { duration: MOTION_DURATION.dialog, ease: MOTION_EASE.outSharp },
    },
    exit: {
        opacity: 0,
        y: 4,
        scale: 0.99,
        transition: { duration: 0.15, ease: MOTION_EASE.exit },
    },
};

export const collapseVariants: Variants = {
    initial: { opacity: 0, height: 0, y: -4 },
    animate: {
        opacity: 1,
        height: 'auto',
        y: 0,
        transition: {
            height: { duration: MOTION_DURATION.dialog, ease: MOTION_EASE.outSharp },
            opacity: { duration: 0.16, ease: MOTION_EASE.inOutCalm },
            y: { duration: MOTION_DURATION.dialog, ease: MOTION_EASE.outSharp },
        },
    },
    exit: {
        opacity: 0,
        height: 0,
        y: -4,
        transition: {
            height: { duration: 0.16, ease: MOTION_EASE.exit },
            opacity: { duration: 0.12, ease: MOTION_EASE.exit },
            y: { duration: 0.14, ease: MOTION_EASE.exit },
        },
    },
};

export const alertVariants: Variants = {
    initial: { opacity: 0, y: -4 },
    animate: {
        opacity: 1,
        y: 0,
        transition: { duration: MOTION_DURATION.checkbox, ease: MOTION_EASE.outSharp },
    },
    exit: {
        opacity: 0,
        y: -4,
        transition: { duration: 0.14, ease: MOTION_EASE.exit },
    },
};

export const listRowVariants: Variants = {
    initial: { opacity: 0, y: 6 },
    animate: {
        opacity: 1,
        y: 0,
        transition: { duration: MOTION_DURATION.checkbox, ease: MOTION_EASE.outSharp },
    },
    exit: {
        opacity: 0,
        y: -4,
        transition: { duration: 0.15, ease: MOTION_EASE.exit },
    },
};
