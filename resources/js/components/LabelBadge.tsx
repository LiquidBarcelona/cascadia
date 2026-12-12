import type { Label, LabelColour } from '../types';

export const labelColours: { value: LabelColour; name: string; className: string; bar: string }[] = [
    { value: 'green', name: 'Verde', className: 'bg-green-100 text-green-900', bar: 'bg-green-500' },
    { value: 'yellow', name: 'Amarillo', className: 'bg-yellow-100 text-yellow-900', bar: 'bg-yellow-400' },
    { value: 'orange', name: 'Naranja', className: 'bg-orange-100 text-orange-900', bar: 'bg-orange-500' },
    { value: 'red', name: 'Rojo', className: 'bg-red-100 text-red-900', bar: 'bg-red-500' },
    { value: 'purple', name: 'Morado', className: 'bg-purple-100 text-purple-900', bar: 'bg-purple-500' },
    { value: 'blue', name: 'Azul', className: 'bg-blue-100 text-blue-900', bar: 'bg-blue-500' },
    { value: 'sky', name: 'Celeste', className: 'bg-sky-100 text-sky-900', bar: 'bg-sky-400' },
    { value: 'grey', name: 'Gris', className: 'bg-zinc-200 text-zinc-800', bar: 'bg-zinc-400' },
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
