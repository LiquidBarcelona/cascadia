import { Link } from '@inertiajs/react';
import { GripVertical, ListChecks } from 'lucide-react';

import type { Card, ChecklistItem, Label } from '../../types';
import Spinner from '../ui/Spinner';
import { isPending } from './CardComposer';
import CardLabels from '../card/CardLabels';
import DueDate, { dueOn } from '../DueDate';
import { AvatarStack } from '../ui/Avatar';
import Badge from '../ui/Badge';

interface CardTileProps {
    card: Card;
    labels: Label[];
    query: string;
    draggable: boolean;
}

const tileClasses =
    'flex items-start gap-1.5 rounded-md border border-border bg-surface-raised px-2 py-1.5 text-sm shadow-xs';

export default function CardTile({ card, labels, query, draggable }: CardTileProps) {
    if (isPending(card)) {
        // Not stored yet: there is no card page to open until the server answers.
        return (
            <div aria-busy="true" className={`${tileClasses} opacity-70`}>
                <span className="min-w-0 flex-1 text-text">{card.title}</span>
                <span className="mt-0.5 flex shrink-0 text-text-subtle">
                    <Spinner label="Guardando" className="size-3.5" />
                </span>
            </div>
        );
    }

    return (
        <Link
            href={`/cards/${card.id}${query}`}
            preserveScroll
            draggable={false}
            className={`${tileClasses} transition-colors hover:border-border-strong hover:bg-surface-hover
                ${draggable ? 'cursor-grab' : ''}`}
        >
            {draggable && <GripVertical aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-text-subtle" />}
            <span className="flex min-w-0 flex-1 flex-col gap-1">
                <CardLabels card={card} labels={labels} />
                <span className="text-text">{card.title}</span>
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
        <span className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="flex flex-wrap items-center gap-1.5">
                <DueDate card={card} />
                <ChecklistProgress items={items} />
            </span>
            <AvatarStack users={assignees} size="xs" description={(user) => `Responsable: ${user.name}`} />
        </span>
    );
}

function ChecklistProgress({ items }: { items: ChecklistItem[] }) {
    if (items.length === 0) {
        return null;
    }

    const done = items.filter((item) => item.done).length;

    return (
        <Badge
            tone={done === items.length ? 'success' : 'neutral'}
            title={`Checklist: ${done} de ${items.length} completados`}
        >
            <ListChecks aria-hidden="true" className="size-3" />
            <span className="sr-only">Checklist: </span>
            {done}/{items.length}
        </Badge>
    );
}
