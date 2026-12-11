import { Link } from '@inertiajs/react';

import type { Card, ChecklistItem, Label } from '../../types';
import AssigneeInitials from '../AssigneeInitials';
import CardLabels from '../card/CardLabels';
import DueDate, { dueOn } from '../DueDate';

interface CardTileProps {
    card: Card;
    labels: Label[];
    query: string;
    draggable: boolean;
}

export default function CardTile({ card, labels, query, draggable }: CardTileProps) {
    return (
        <Link
            href={`/cards/${card.id}${query}`}
            preserveScroll
            draggable={false}
            className={`flex items-start gap-2 rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm shadow-sm hover:border-zinc-400 ${draggable ? 'cursor-grab' : ''}`}
        >
            {draggable && (
                <span aria-hidden="true" className="select-none text-zinc-400">
                    ⠿
                </span>
            )}
            <span className="flex flex-col gap-1">
                <CardLabels card={card} labels={labels} />
                <span>{card.title}</span>
                <CardFooter card={card} />
            </span>
        </Link>
    );
}

function CardFooter({ card }: { card: Card }) {
    const assignees = card.assignees ?? [];
    const items = card.checklist_items ?? [];
    if (assignees.length === 0 && !dueOn(card) && items.length === 0) {
        return null;
    }

    return (
        <span className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex flex-wrap items-center gap-2">
                <DueDate card={card} />
                <ChecklistProgress items={items} />
            </span>
            <AssigneeInitials users={assignees} />
        </span>
    );
}

function ChecklistProgress({ items }: { items: ChecklistItem[] }) {
    if (items.length === 0) {
        return null;
    }

    const done = items.filter((item) => item.done).length;
    const complete = done === items.length;

    return (
        <span
            title={`Checklist: ${done} de ${items.length} completados`}
            className={`rounded px-1.5 py-0.5 text-xs font-medium ${complete ? 'bg-green-100 text-green-800' : 'bg-zinc-100 text-zinc-700'}`}
        >
            <span aria-hidden="true">☑ </span>
            <span className="sr-only">Checklist: </span>
            {done}/{items.length}
        </span>
    );
}
