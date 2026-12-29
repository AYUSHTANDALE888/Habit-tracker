import clsx from 'clsx';
import { HABIT_COLORS } from '../../lib/colors';

interface ColorSwatchPickerProps {
    value: string;
    onChange: (hex: string) => void;
    label: string;
}

export const ColorSwatchPicker = ({ value, onChange, label }: ColorSwatchPickerProps) => {
    return (
        <div className="flex items-center gap-2" role="radiogroup" aria-label={label}>
            {HABIT_COLORS.map((swatch) => (
                <button
                    key={swatch.value}
                    type="button"
                    role="radio"
                    aria-checked={value === swatch.value}
                    aria-label={swatch.name}
                    onClick={() => onChange(swatch.value)}
                    className={clsx(
                        'h-6 w-6 rounded-full border-2 transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer',
                        value === swatch.value
                            ? 'border-main scale-110'
                            : 'border-border-token opacity-85 hover:opacity-100'
                    )}
                    style={{ backgroundColor: swatch.value }}
                />
            ))}
        </div>
    );
};
