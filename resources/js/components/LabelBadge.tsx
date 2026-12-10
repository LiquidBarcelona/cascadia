import type { Label, LabelColour } from '../types';

export const labelColours: { value: LabelColour; name: string; className: string }[] = [
    { value: 'green', name: 'Verde', className: 'bg-green-200 text-green-900' },
    { value: 'yellow', name: 'Amarillo', className: 'bg-yellow-200 text-yellow-900' },
    { value: 'orange', name: 'Naranja', className: 'bg-orange-200 text-orange-900' },
    { value: 'red', name: 'Rojo', className: 'bg-red-200 text-red-900' },
    { value: 'purple', name: 'Morado', className: 'bg-purple-200 text-purple-900' },
    { value: 'blue', name: 'Azul', className: 'bg-blue-200 text-blue-900' },
    { value: 'sky', name: 'Celeste', className: 'bg-sky-200 text-sky-900' },
    { value: 'grey', name: 'Gris', className: 'bg-zinc-200 text-zinc-900' },
];

export function colourClass(colour: LabelColour): string {
    return labelColours.find((option) => option.value === colour)?.className ?? '';
}

export default function LabelBadge({ label }: { label: Label }) {
    return (
        <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${colourClass(label.colour)}`}>
            {label.name}
        </span>
    );
}
