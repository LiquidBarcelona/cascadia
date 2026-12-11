import { CalendarDays } from 'lucide-react';

import type { Card } from '../types';
import Badge from './ui/Badge';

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
        <Badge tone={overdue ? 'danger' : 'neutral'}>
            <CalendarDays aria-hidden="true" className="size-3" />
            <time dateTime={date}>{formatDueDate(date)}</time>
            {overdue && <span className="font-semibold">· Vencida</span>}
        </Badge>
    );
}
