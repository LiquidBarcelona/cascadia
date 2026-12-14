import { CalendarDays } from 'lucide-react';

import type { Card } from '../types';
import { intlLocale, t } from './i18n';
import Badge from './ui/Badge';

export function dueOn(card: Card): string | null {
    return card.due_at ? card.due_at.slice(0, 10) : null;
}

export function isOverdue(date: string): boolean {
    return date < localToday();
}

/** Due today or tomorrow, in the browser's own calendar. */
export function isDueSoon(date: string): boolean {
    return date === localToday() || date === localToday(1);
}

export function localToday(daysAhead = 0): string {
    const now = new Date();
    now.setDate(now.getDate() + daysAhead);

    return isoDate(now);
}

/** A local calendar day as 'YYYY-MM-DD'. */
export function isoDate(day: Date): string {
    const month = String(day.getMonth() + 1).padStart(2, '0');
    const date = String(day.getDate()).padStart(2, '0');

    return `${day.getFullYear()}-${month}-${date}`;
}

export function toDate(date: string): Date {
    const [year, month, day] = date.split('-').map(Number);

    return new Date(year, month - 1, day);
}

export function formatDueDate(date: string): string {
    return toDate(date).toLocaleDateString(intlLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
}

/** '12 dic'; the year only shows when it is not this one. */
export function formatShortDueDate(date: string): string {
    const day = toDate(date);
    const thisYear = day.getFullYear() === new Date().getFullYear();

    return day.toLocaleDateString(intlLocale(), {
        day: 'numeric',
        month: 'short',
        year: thisYear ? undefined : 'numeric',
    });
}

export function formatLongDueDate(date: string): string {
    return toDate(date).toLocaleDateString(intlLocale(), { day: 'numeric', month: 'long', year: 'numeric' });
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
            {overdue && <span className="font-semibold">· {t('dates.overdue')}</span>}
        </Badge>
    );
}
