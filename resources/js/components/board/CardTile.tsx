import { Link, router } from '@inertiajs/react';
import { AlignLeft, CalendarDays, Eye, ListChecks, MessageSquare, Paperclip, Pencil } from 'lucide-react';
import { memo, type ReactNode } from 'react';

import type { Card, Label } from '../../types';
import { labelsOf } from '../card/CardLabels';
import { dueOn, formatLongDueDate, formatShortDueDate, isDueSoon, isOverdue } from '../DueDate';
import { t, tc } from '../i18n';
import LabelBadge, { barClass, labelBarClasses } from '../LabelBadge';
import { AvatarStack } from '../ui/Avatar';
import Badge, { type BadgeTone } from '../ui/Badge';
import IconButton from '../ui/IconButton';
import Spinner from '../ui/Spinner';
import Tooltip from '../ui/Tooltip';
import { isPending } from './CardComposer';
import { useBoardKeys, useIsTabStop } from './BoardKeyboard';
import { useCardViewers, type Viewer } from './BoardPresence';
import useLabelNames from './useLabelNames';

interface CardTileProps {
    card: Card;
    labels: Label[];
    query: string;
    /** The grip that picks the card up, when this member may move it. */
    handle?: ReactNode;
}

/** The look of a card on the board, shared with the ghost a leaving card leaves behind. */
export const tileClasses = 'rounded-md border border-border bg-surface-raised px-2 py-1.5 text-sm shadow-xs';

/**
 * Memoised: a board of five hundred cards redraws this five hundred times, and
 * a drag asks for a redraw every time the card under the pointer changes. Only
 * the tiles whose own card changed do the work; the rest keep what they drew.
 * Which means the props have to stay the same objects from one render to the
 * next — see the grip `SortableCard` hands down.
 */
const CardTile = memo(function CardTile({ card, labels, query, handle = null }: CardTileProps) {
    const keys = useBoardKeys();
    const tabStop = useIsTabStop(card.id);

    if (isPending(card)) {
        // Not stored yet: there is no card page to open until the server answers.
        return (
            <div aria-busy="true" className={`flex items-start gap-1.5 opacity-70 ${tileClasses}`}>
                <span className="line-clamp-4 min-w-0 flex-1 break-words text-text">{card.title}</span>
                <span className="mt-0.5 flex shrink-0 text-text-subtle">
                    <Spinner label={t('board.tile.saving')} className="size-3.5" />
                </span>
            </div>
        );
    }

    const href = `/cards/${card.id}${query}`;
    const open = () => router.visit(href, { preserveScroll: true });

    return (
        // The title is the link; the rest of the tile opens the card too, for the mouse, without nesting
        // the label switch and the pencil inside the link.
        <div
            data-card-id={card.id}
            onMouseEnter={() => keys?.hovered(card.id)}
            onMouseLeave={() => keys?.hovered(null)}
            onClick={(event) => {
                if (!(event.target as Element).closest('a, button')) {
                    open();
                }
            }}
            className={`group/tile relative flex cursor-pointer flex-col transition-[translate,box-shadow,border-color]
                hover:-translate-y-px hover:border-border-strong hover:shadow-md
                has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-0 has-[a:focus-visible]:outline-accent
                ${handle ? 'active:cursor-grabbing' : ''} ${tileClasses}`}
        >
            <Cover card={card} />
            <span className="flex items-start gap-1.5">
                {handle}
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <LabelStrip card={card} labels={labels} />
                    <Link
                        href={href}
                        preserveScroll
                        draggable={false}
                        data-card-link
                        tabIndex={keys ? (tabStop ? 0 : -1) : undefined}
                        onFocus={() => keys?.focused(card.id)}
                        className="line-clamp-4 break-words text-text focus-visible:outline-none"
                    >
                        {card.title}
                    </Link>
                    <CardFooter card={card} />
                </span>
            </span>
            <span
                // A phone has no hover to reveal it, and a tap on the tile already opens the card.
                className="absolute top-1 right-1 opacity-0 transition-opacity group-hover/tile:opacity-100
                    group-focus-within/tile:opacity-100 max-sm:hidden"
            >
                <IconButton
                    label={keys?.canEdit ? t('board.tile.quick_edit') : t('board.tile.open')}
                    variant="secondary"
                    size="sm"
                    align="end"
                    onClick={keys?.canEdit ? () => keys.quickEdit(card.id) : open}
                >
                    <Pencil aria-hidden="true" className="size-3.5" />
                </IconButton>
            </span>
        </div>
    );
});

export default CardTile;

/** Bleeds over the tile's padding to its border, so the tile reads as topped by it. */
function Cover({ card }: { card: Card }) {
    const edge = '-mx-2 -mt-1.5 mb-1.5 rounded-t-[calc(var(--radius-md)-1px)]';

    if (card.cover_colour) {
        return <span aria-hidden="true" className={`block h-8 ${edge} ${barClass(card.cover_colour)}`} />;
    }
    if (card.cover_attachment_id) {
        return (
            <img
                src={`/attachments/${card.cover_attachment_id}`}
                alt=""
                loading="lazy"
                decoding="async"
                draggable={false}
                className={`block h-32 max-w-none bg-surface-sunken object-cover ${edge} w-[calc(100%+1rem)]`}
            />
        );
    }

    return null;
}

function LabelStrip({ card, labels }: { card: Card; labels: Label[] }) {
    const names = useLabelNames();
    const onCard = labelsOf(card, labels);
    if (onCard.length === 0) {
        return null;
    }

    return (
        <button
            type="button"
            aria-pressed={names.shown}
            title={names.shown ? t('board.tile.hide_labels') : t('board.tile.show_labels')}
            onClick={names.toggle}
            className="flex cursor-pointer flex-wrap gap-1 self-start rounded-sm"
        >
            <span className="sr-only">{t('board.tile.label_names')} </span>
            {onCard.map((label) =>
                names.shown ? (
                    <LabelBadge key={label.id} label={label} />
                ) : (
                    <span
                        key={label.id}
                        title={label.name}
                        className={`${labelBarClasses} transition-opacity hover:opacity-80 ${barClass(label.colour)}`}
                    >
                        <span className="sr-only">{label.name}</span>
                    </span>
                ),
            )}
        </button>
    );
}

function CardFooter({ card }: { card: Card }) {
    const badges = cardBadges(card);
    const assignees = card.assignees ?? [];
    const viewers = useCardViewers(card.id);
    if (badges.length === 0 && assignees.length === 0 && viewers.length === 0) {
        return null;
    }

    return (
        <span className="flex items-end justify-between gap-1.5">
            <span className="flex flex-wrap items-center gap-1">
                {badges.map((badge) => (
                    <Tooltip key={badge.key} label={badge.label} placement="top" align="start">
                        <Badge tone={badge.tone}>
                            {badge.icon}
                            {badge.text && <span aria-hidden="true">{badge.text}</span>}
                            <span className="sr-only">{badge.label}</span>
                        </Badge>
                    </Tooltip>
                ))}
            </span>
            <span className="ml-auto flex shrink-0 items-center gap-1.5">
                <Viewers viewers={viewers} />
                <AvatarStack
                    users={assignees}
                    size="xs"
                    description={(user) => t('board.tile.assignee', { name: user.name })}
                />
            </span>
        </span>
    );
}

/** Who else has this card open right now, in an accent ring so they read as live, not assigned. */
function Viewers({ viewers }: { viewers: Viewer[] }) {
    if (viewers.length === 0) {
        return null;
    }

    const names = viewers.map((viewer) => viewer.name).join(', ');
    const label = tc('board.tile.viewers', viewers.length, { names });

    return (
        <Tooltip label={label} placement="top" align="end">
            <span role="img" aria-label={label} className="flex">
                <AvatarStack users={viewers} size="xs" max={3} ring="accent" description={() => ''} />
            </span>
        </Tooltip>
    );
}

interface TileBadge {
    key: string;
    tone: BadgeTone;
    icon: ReactNode;
    /** What the badge shows; the label says it in full for the tooltip and screen readers. */
    text?: string;
    label: string;
}

function cardBadges(card: Card): TileBadge[] {
    const badges: TileBadge[] = [];
    const icon = 'size-3';

    const due = dueOn(card);
    if (due) {
        const overdue = isOverdue(due);
        badges.push({
            key: 'due',
            tone: overdue ? 'danger' : isDueSoon(due) ? 'warning' : 'neutral',
            icon: <CalendarDays aria-hidden="true" className={icon} />,
            text: formatShortDueDate(due),
            label: t(overdue ? 'board.tile.overdue' : 'board.tile.due', { date: formatLongDueDate(due) }),
        });
    }

    const items = card.checklist_items ?? [];
    if (items.length > 0) {
        const done = items.filter((item) => item.done).length;
        badges.push({
            key: 'checklist',
            tone: done === items.length ? 'success' : 'neutral',
            icon: <ListChecks aria-hidden="true" className={icon} />,
            text: `${done}/${items.length}`,
            label: t('board.tile.checklist', { done, total: items.length }),
        });
    }

    const comments = card.comments_count ?? 0;
    if (comments > 0) {
        badges.push({
            key: 'comments',
            tone: 'neutral',
            icon: <MessageSquare aria-hidden="true" className={icon} />,
            text: String(comments),
            label: tc('board.tile.comments', comments),
        });
    }

    const attachments = card.attachments_count ?? 0;
    if (attachments > 0) {
        badges.push({
            key: 'attachments',
            tone: 'neutral',
            icon: <Paperclip aria-hidden="true" className={icon} />,
            text: String(attachments),
            label: tc('board.tile.attachments', attachments),
        });
    }

    if (card.description?.trim()) {
        badges.push({
            key: 'description',
            tone: 'neutral',
            icon: <AlignLeft aria-hidden="true" className={icon} />,
            label: t('board.tile.has_description'),
        });
    }

    if (card.followers_exists) {
        badges.push({
            key: 'following',
            tone: 'neutral',
            icon: <Eye aria-hidden="true" className={icon} />,
            label: t('board.tile.following'),
        });
    }

    return badges;
}
