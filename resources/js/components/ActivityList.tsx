import { Link } from '@inertiajs/react';

import type { Activity } from '../types';
import { formatDueDate } from './DueDate';
import { colourName } from './LabelBadge';
import RelativeTime from './RelativeTime';

interface Props {
    activities: Activity[];
    showCard?: boolean;
}

export default function ActivityList({ activities, showCard = false }: Props) {
    return (
        <ol className="flex flex-col gap-2.5">
            {activities.map((activity) => (
                <li key={activity.id} className="text-sm">
                    <p className="text-text">
                        <span className="font-medium">{activity.user.name}</span> {describe(activity)}
                        {showCard && activity.data.card && <CardReference activity={activity} />}
                    </p>
                    <RelativeTime timestamp={activity.created_at} className="text-xs text-text-subtle" />
                </li>
            ))}
        </ol>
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
