import type { Card } from '../types';

export function dueOn(card: Card): string | null {
    return card.due_at ? card.due_at.slice(0, 10) : null;
}

export function isOverdue(date: string): boolean {
    return date < localToday();
}

function localToday(): string {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    return `${now.getFullYear()}-${month}-${day}`;
}

export function formatDueDate(date: string): string {
    const [year, month, day] = date.split('-').map(Number);

    return new Date(year, month - 1, day).toLocaleDateString('es-ES', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}

export default function DueDate({ card }: { card: Card }) {
    const date = dueOn(card);
    if (!date) {
        return null;
    }
    const overdue = isOverdue(date);

    return (
        <span
            className={`inline-block rounded px-1.5 py-0.5 text-xs font-medium ${overdue ? 'bg-red-600 text-white' : 'bg-zinc-100 text-zinc-700'}`}
        >
            <time dateTime={date}>{formatDueDate(date)}</time>
            {overdue && ' · Vencida'}
        </span>
    );
}
