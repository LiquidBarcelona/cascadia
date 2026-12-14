import type { Activity, Card, Comment, User } from '../../types';
import { ActivityItem } from '../ActivityList';
import { t } from '../i18n';
import useStoredFlag from '../useStoredFlag';
import Button from '../ui/Button';
import { CommentComposer, CommentItem } from './CardComments';

interface Props {
    card: Card;
    comments: Comment[];
    activities: Activity[];
    mentionable: User[];
}

type Entry = { kind: 'comment'; at: string; comment: Comment } | { kind: 'activity'; at: string; activity: Activity };

/**
 * Comments and the card's history in one list, newest first. The history is
 * the detail: «Mostrar detalles» brings it in, per user. A «commented» entry
 * would only repeat the comment beside it, so it never shows.
 */
export default function CardTimeline({ card, comments, activities, mentionable }: Props) {
    const details = useStoredFlag('card-details');
    const history = activities.filter((activity) => activity.type !== 'comment_added');
    const entries = timeline(comments, details.on ? history : []);

    return (
        <section aria-labelledby="card-timeline-title" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
                <h3 id="card-timeline-title" className="text-sm font-medium text-text">
                    {t('card.timeline.title')}
                </h3>
                {history.length > 0 && (
                    <Button variant="ghost" size="sm" aria-pressed={details.on} onClick={details.toggle}>
                        {details.on ? t('card.timeline.hide_details') : t('card.timeline.show_details')}
                    </Button>
                )}
            </div>
            <CommentComposer card={card} mentionable={mentionable} />
            {entries.length === 0 ? (
                <p className="text-sm text-text-muted">
                    {comments.length === 0 && history.length > 0
                        ? t('card.timeline.no_comments')
                        : t('card.timeline.empty')}
                </p>
            ) : (
                <ol className="flex flex-col gap-3.5">
                    {entries.map((entry) =>
                        entry.kind === 'comment' ? (
                            <CommentItem
                                key={`c${entry.comment.id}`}
                                comment={entry.comment}
                                mentionable={mentionable}
                            />
                        ) : (
                            <ActivityItem key={`a${entry.activity.id}`} activity={entry.activity} />
                        ),
                    )}
                </ol>
            )}
        </section>
    );
}

function timeline(comments: Comment[], activities: Activity[]): Entry[] {
    const entries: Entry[] = [
        ...comments.map((comment) => ({ kind: 'comment' as const, at: comment.created_at, comment })),
        ...activities.map((activity) => ({ kind: 'activity' as const, at: activity.created_at, activity })),
    ];

    // Stable sort: entries from the same instant keep the order the server gave them.
    return entries.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
