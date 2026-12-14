import { Link } from '@inertiajs/react';

import type { Activity } from '../types';
import { formatDueDate } from './DueDate';
import { t } from './i18n';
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
                <span className="font-medium">{t('activity.deleted_card', { card: activity.data.card ?? '' })}</span>
            )}
        </>
    );
}

export function describe({ type, data }: Activity): string {
    switch (type) {
        case 'card_created':
            return t('activity.types.card_created', { column: data.column ?? '' });
        case 'card_moved':
            return t('activity.types.card_moved', { from: data.from ?? '', to: data.to ?? '' });
        case 'assignee_added':
            return t('activity.types.assignee_added', { assignee: data.assignee ?? '' });
        case 'assignee_removed':
            return t('activity.types.assignee_removed', { assignee: data.assignee ?? '' });
        case 'title_edited':
            return t('activity.types.title_edited', { from: data.from ?? '', to: data.to ?? '' });
        case 'description_edited':
            return t('activity.types.description_edited');
        case 'due_date_set':
            return t('activity.types.due_date_set', { date: formatDueDate(data.due_on ?? '') });
        case 'due_date_removed':
            return t('activity.types.due_date_removed');
        case 'label_added':
            return t('activity.types.label_added', { label: data.label ?? '' });
        case 'label_removed':
            return t('activity.types.label_removed', { label: data.label ?? '' });
        case 'card_archived':
            return t('activity.types.card_archived');
        case 'card_restored':
            return t('activity.types.card_restored');
        case 'comment_added':
            return t('activity.types.comment_added');
        case 'checklist_item_added':
            return t('activity.types.checklist_item_added', { item: data.item ?? '' });
        case 'checklist_item_renamed':
            return t('activity.types.checklist_item_renamed', { from: data.from ?? '', to: data.to ?? '' });
        case 'checklist_item_completed':
            return t('activity.types.checklist_item_completed', { item: data.item ?? '' });
        case 'checklist_item_reopened':
            return t('activity.types.checklist_item_reopened', { item: data.item ?? '' });
        case 'checklist_item_removed':
            return t('activity.types.checklist_item_removed', { item: data.item ?? '' });
        case 'attachment_added':
            return t('activity.types.attachment_added', { attachment: data.attachment ?? '' });
        case 'attachment_removed':
            return t('activity.types.attachment_removed', { attachment: data.attachment ?? '' });
        case 'cover_set':
            return data.attachment
                ? t('activity.types.cover_set_attachment', { attachment: data.attachment })
                : t('activity.types.cover_set_colour', { colour: colourName(data.colour).toLowerCase() });
        case 'cover_removed':
            return t('activity.types.cover_removed');
        case 'column_added':
            return t('activity.types.column_added', { column: data.column ?? '' });
        case 'column_renamed':
            return t('activity.types.column_renamed', { from: data.from ?? '', to: data.to ?? '' });
        case 'column_archived':
            return t('activity.types.column_archived', { column: data.column ?? '' });
        case 'column_restored':
            return t('activity.types.column_restored', { column: data.column ?? '' });
    }
}
