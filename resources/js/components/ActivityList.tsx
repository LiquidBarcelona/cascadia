import { Link } from '@inertiajs/react';

import type { Activity } from '../types';
import { formatDueDate } from './DueDate';
import { colourName } from './LabelBadge';
import RelativeTime from './RelativeTime';
import Avatar from './ui/Avatar';

interface Props {
    activities: Activity[];
    showCard?: boolean;
}

/** The board's history, as the rows of a list; the card's own timeline draws the same rows. */
export default function ActivityList({ activities, showCard = false }: Props) {
    return (
        <ol className="divide-y divide-border rounded-lg border border-border bg-surface-raised">
            {activities.map((activity) => (
                <ActivityItem key={activity.id} activity={activity} showCard={showCard} className="px-3 py-2.5" />
            ))}
        </ol>
    );
}

/** One thing somebody did: who, what, and how long ago. */
export function ActivityItem({
    activity,
    showCard = false,
    className = '',
}: {
    activity: Activity;
    showCard?: boolean;
    className?: string;
}) {
    return (
        <li className={`flex items-start gap-2 text-sm ${className}`}>
            <Avatar user={activity.user} size="sm" description="" className="mt-0.5 shrink-0" />
            <p className="min-w-0 flex-1 pt-0.5 text-text-muted">
                <span className="font-medium text-text">{activity.user.name}</span> {describe(activity)}
                {showCard && activity.data.card && <CardReference activity={activity} />}{' '}
                <RelativeTime timestamp={activity.created_at} className="text-xs text-text-subtle" />
            </p>
        </li>
    );
}

function CardReference({ activity }: { activity: Activity }) {
    return (
        <>
            {' · '}
            {activity.card_id ? (
                <Link href={`/cards/${activity.card_id}`} className="font-medium text-accent-text hover:underline">
                    {activity.data.card}
                </Link>
            ) : (
                <span className="font-medium">{activity.data.card} (eliminada)</span>
            )}
        </>
    );
}

export function describe({ type, data }: Activity): string {
    switch (type) {
        case 'card_created':
            return `creó la tarjeta en «${data.column}»`;
        case 'card_moved':
            return `movió la tarjeta de «${data.from}» a «${data.to}»`;
        case 'assignee_added':
            return `asignó la tarjeta a ${data.assignee}`;
        case 'assignee_removed':
            return `quitó a ${data.assignee} de la tarjeta`;
        case 'title_edited':
            return `cambió el título de «${data.from}» a «${data.to}»`;
        case 'description_edited':
            return 'editó la descripción';
        case 'due_date_set':
            return `puso la fecha de vencimiento al ${formatDueDate(data.due_on ?? '')}`;
        case 'due_date_removed':
            return 'quitó la fecha de vencimiento';
        case 'label_added':
            return `añadió la etiqueta «${data.label}»`;
        case 'label_removed':
            return `quitó la etiqueta «${data.label}»`;
        case 'card_archived':
            return 'archivó la tarjeta';
        case 'card_restored':
            return 'restauró la tarjeta';
        case 'comment_added':
            return 'comentó en la tarjeta';
        case 'checklist_item_added':
            return `añadió «${data.item}» a la checklist`;
        case 'checklist_item_renamed':
            return `cambió «${data.from}» de la checklist a «${data.to}»`;
        case 'checklist_item_completed':
            return `marcó «${data.item}» de la checklist`;
        case 'checklist_item_reopened':
            return `desmarcó «${data.item}» de la checklist`;
        case 'checklist_item_removed':
            return `quitó «${data.item}» de la checklist`;
        case 'attachment_added':
            return `adjuntó «${data.attachment}»`;
        case 'attachment_removed':
            return `eliminó el adjunto «${data.attachment}»`;
        case 'cover_set':
            return data.attachment
                ? `puso «${data.attachment}» como portada`
                : `puso una portada de color ${colourName(data.colour).toLowerCase()}`;
        case 'cover_removed':
            return 'quitó la portada';
        case 'column_added':
            return `añadió la columna «${data.column}»`;
        case 'column_renamed':
            return `renombró la columna «${data.from}» a «${data.to}»`;
        case 'column_archived':
            return `archivó la columna «${data.column}»`;
        case 'column_restored':
            return `restauró la columna «${data.column}»`;
    }
}
