import type { Label, LabelColour } from '../types';

/** Every class is spelled out whole so Tailwind finds it; the colours are tokens in `app.css`. */
export const labelColours: { value: LabelColour; name: string; className: string; bar: string }[] = [
    { value: 'green', name: 'Verde', className: 'bg-label-green-soft text-label-green-text', bar: 'bg-label-green' },
    {
        value: 'yellow',
        name: 'Amarillo',
        className: 'bg-label-yellow-soft text-label-yellow-text',
        bar: 'bg-label-yellow',
    },
    {
        value: 'orange',
        name: 'Naranja',
        className: 'bg-label-orange-soft text-label-orange-text',
        bar: 'bg-label-orange',
    },
    { value: 'red', name: 'Rojo', className: 'bg-label-red-soft text-label-red-text', bar: 'bg-label-red' },
    {
        value: 'purple',
        name: 'Morado',
        className: 'bg-label-purple-soft text-label-purple-text',
        bar: 'bg-label-purple',
    },
    { value: 'blue', name: 'Azul', className: 'bg-label-blue-soft text-label-blue-text', bar: 'bg-label-blue' },
    { value: 'sky', name: 'Celeste', className: 'bg-label-sky-soft text-label-sky-text', bar: 'bg-label-sky' },
    { value: 'grey', name: 'Gris', className: 'bg-label-grey-soft text-label-grey-text', bar: 'bg-label-grey' },
];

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
