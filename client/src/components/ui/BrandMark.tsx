import { Check } from 'lucide-react';

export const BrandMark = ({ size = 'md' }: { size?: 'sm' | 'md' }) => {
    const boxSize = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8';
    const iconSize = size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]';

    return (
        <div className="flex items-center gap-2.5">
            <span
                className={`flex ${boxSize} items-center justify-center rounded border-[1.5px] border-accent bg-accent text-on-accent shrink-0`}
                aria-hidden="true"
            >
                <Check className={`${iconSize} stroke-[2.5]`} />
            </span>
            <span className="font-display text-xl font-bold tracking-tight text-main">HabitFlow</span>
        </div>
    );
};
