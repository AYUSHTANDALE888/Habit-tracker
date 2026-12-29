export const HABIT_COLORS = [
    { name: 'Muted Teal', value: '#388186' },
    { name: 'Charcoal', value: '#292929' },
    { name: 'Soft Mint', value: '#A5E9E1' },
    { name: 'Deep Teal', value: '#2D6B70' },
    { name: 'Graphite', value: '#595959' },
] as const;

export const HABIT_ICON_OPTIONS = [
    { value: '', label: 'None' },
    { value: 'activity', label: 'Activity' },
    { value: 'droplets', label: 'Hydration' },
    { value: 'focus', label: 'Focus' },
    { value: 'book', label: 'Reading' },
    { value: 'pen', label: 'Journal' },
    { value: 'coffee', label: 'Caffeine' },
    { value: 'footprints', label: 'Steps' },
] as const;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
    return EMAIL_REGEX.test(email.trim());
}
