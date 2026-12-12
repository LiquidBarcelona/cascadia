import { Link } from '@inertiajs/react';
import { CalendarDays } from 'lucide-react';

import { backgroundOf } from '../components/board/backgrounds';
import { dueOn, formatShortDueDate, localToday } from '../components/DueDate';
import LabelBadge from '../components/LabelBadge';
import Badge from '../components/ui/Badge';
import AppLayout from '../layouts/AppLayout';
import type { Card } from '../types';

type Group = 'overdue' | 'today' | 'week' | 'later' | 'none';

const groups: { key: Group; title: string }[] = [
    { key: 'overdue', title: 'Vencidas' },
    { key: 'today', title: 'Hoy' },
    { key: 'week', title: 'Esta semana' },
    { key: 'later', title: 'Más adelante' },
    { key: 'none', title: 'Sin fecha' },
];

/** Which group a card falls in, by the browser's calendar; a week ends on Sunday. */
function groupOf(card: Card): Group {
    const date = dueOn(card);
    if (!date) {
        return 'none';
    }
    const today = localToday();
    if (date < today) {
        return 'overdue';
    }
    if (date === today) {
        return 'today';
    }

    return date <= localToday((7 - new Date().getDay()) % 7) ? 'week' : 'later';
}

export default function MyTasks({ cards }: { cards: Card[] }) {
    const grouped = groups
        .map((group) => ({ ...group, cards: cards.filter((card) => groupOf(card) === group.key) }))
        .filter((group) => group.cards.length > 0);

    return (
        <AppLayout>
            <h1 className="text-xl font-semibold tracking-tight">Mis tareas</h1>

            {cards.length === 0 ? (
                <p className="mt-10 text-sm text-text-muted">No tienes tarjetas asignadas.</p>
            ) : (
                <div className="mt-5 space-y-6">
                    {grouped.map((group) => (
                        <section key={group.key} aria-labelledby={`group-${group.key}`}>
                            <h2
                                id={`group-${group.key}`}
                                className={`mb-2 flex items-center gap-2 text-sm font-semibold ${
                                    group.key === 'overdue' ? 'text-danger-text' : 'text-text-muted'
                                }`}
                            >
                                {group.title}
                                <span className="text-xs font-normal text-text-subtle">{group.cards.length}</span>
                            </h2>
                            <ul className="divide-y divide-border rounded-lg border border-border bg-surface-raised">
                                {group.cards.map((card) => (
                                    <li key={card.id}>
                                        <TaskRow card={card} overdue={group.key === 'overdue'} />
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </div>
            )}
        </AppLayout>
    );
}

function TaskRow({ card, overdue }: { card: Card; overdue: boolean }) {
    const board = card.column?.board;
    const date = dueOn(card);

    return (
        <Link
            href={`/cards/${card.id}`}
            className="flex items-start gap-3 px-3 py-2.5 transition-colors hover:bg-surface-hover"
        >
            {/* The board's colour, round: a bordered square at the start of a row reads as a checkbox.
                A board with no colour takes the sunken surface, as its tile does: filled, never hollow,
                which an empty ring at the start of a row would read as. */}
            <span
                aria-hidden="true"
                style={
                    board && board.background !== 'neutral' ? { background: backgroundOf(board.background) } : undefined
                }
                className={`mt-1.5 size-2.5 shrink-0 rounded-full border border-border
                    ${!board || board.background === 'neutral' ? 'bg-surface-sunken' : ''}`}
            />
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1.5">
                <span className="min-w-0 flex-1 basis-56">
                    <span className="block text-sm font-medium">{card.title}</span>
                    <span className="mt-0.5 block truncate text-xs text-text-subtle">
                        {board?.name} · {card.column?.name}
                    </span>
                </span>
                {/* Labels and date travel together, so a narrow screen never strands the date on a line of its own. */}
                {((card.labels && card.labels.length > 0) || date) && (
                    <span className="flex flex-wrap items-center gap-1.5">
                        {card.labels?.map((label) => (
                            <LabelBadge key={label.id} label={label} />
                        ))}
                        {date && (
                            <Badge tone={overdue ? 'danger' : 'neutral'}>
                                <CalendarDays aria-hidden="true" className="size-3" />
                                <time dateTime={date}>{formatShortDueDate(date)}</time>
                            </Badge>
                        )}
                    </span>
                )}
            </span>
        </Link>
    );
}
