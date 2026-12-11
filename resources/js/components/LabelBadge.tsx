import type { Label, LabelColour } from '../types';

export const labelColours: { value: LabelColour; name: string; className: string }[] = [
    { value: 'green', name: 'Verde', className: 'bg-green-100 text-green-900' },
    { value: 'yellow', name: 'Amarillo', className: 'bg-yellow-100 text-yellow-900' },
    { value: 'orange', name: 'Naranja', className: 'bg-orange-100 text-orange-900' },
    { value: 'red', name: 'Rojo', className: 'bg-red-100 text-red-900' },
    { value: 'purple', name: 'Morado', className: 'bg-purple-100 text-purple-900' },
    { value: 'blue', name: 'Azul', className: 'bg-blue-100 text-blue-900' },
    { value: 'sky', name: 'Celeste', className: 'bg-sky-100 text-sky-900' },
    { value: 'grey', name: 'Gris', className: 'bg-zinc-200 text-zinc-800' },
];

export function colourClass(colour: LabelColour): string {
    return labelColours.find((option) => option.value === colour)?.className ?? '';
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
