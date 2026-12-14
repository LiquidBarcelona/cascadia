import type { Label, LabelColour } from '../types';
import { t } from './i18n';

/** Every class is spelled out whole so Tailwind finds it; the colours are tokens in `app.css`. */
export const labelColours: { value: LabelColour; readonly name: string; className: string; bar: string }[] = [
    colour('green', 'bg-label-green-soft text-label-green-text', 'bg-label-green'),
    colour('yellow', 'bg-label-yellow-soft text-label-yellow-text', 'bg-label-yellow'),
    colour('orange', 'bg-label-orange-soft text-label-orange-text', 'bg-label-orange'),
    colour('red', 'bg-label-red-soft text-label-red-text', 'bg-label-red'),
    colour('purple', 'bg-label-purple-soft text-label-purple-text', 'bg-label-purple'),
    colour('blue', 'bg-label-blue-soft text-label-blue-text', 'bg-label-blue'),
    colour('sky', 'bg-label-sky-soft text-label-sky-text', 'bg-label-sky'),
    colour('grey', 'bg-label-grey-soft text-label-grey-text', 'bg-label-grey'),
];

/** The name is read when shown, so it is always in the page's language. */
function colour(value: LabelColour, className: string, bar: string) {
    return {
        value,
        className,
        bar,
        get name() {
            return t(`layout.ui.colours.${value}`);
        },
    };
}

export function colourClass(colour: LabelColour): string {
    return labelColours.find((option) => option.value === colour)?.className ?? '';
}

export function colourName(colour: LabelColour | undefined): string {
    return labelColours.find((option) => option.value === colour)?.name ?? '';
}

/** The shape of a thin label bar on a card tile, whatever draws it. */
export const labelBarClasses = 'h-2 w-10 rounded-full';

/** The saturated tone of a colour, for the thin bars on card tiles. */
export function barClass(colour: LabelColour): string {
    return labelColours.find((option) => option.value === colour)?.bar ?? '';
}

export default function LabelBadge({ label }: { label: Label }) {
    return (
        <span
            className={`inline-block max-w-40 truncate rounded-sm px-1.5 py-0.5 text-xs font-medium
                ${colourClass(label.colour)}`}
        >
            {label.name}
        </span>
    );
}
