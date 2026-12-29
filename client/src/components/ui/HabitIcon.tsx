import { Activity, BookOpen, Coffee, Crosshair, Droplets, Footprints, PenLine } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
    activity: Activity,
    droplets: Droplets,
    focus: Crosshair,
    book: BookOpen,
    pen: PenLine,
    coffee: Coffee,
    footprints: Footprints,
};

export const HabitIcon = ({
    icon,
    className = 'h-3.5 w-3.5 text-muted shrink-0',
}: {
    icon?: string | null;
    className?: string;
}) => {
    if (!icon) return null;
    const IconComponent = ICON_MAP[icon];
    if (!IconComponent) return null;
    return <IconComponent className={className} aria-hidden="true" />;
};
