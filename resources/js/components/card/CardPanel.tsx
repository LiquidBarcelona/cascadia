import { router } from '@inertiajs/react';
import { Archive, Link2, MoreHorizontal, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import type { Activity, Board, Card, Column, Comment, Label, User } from '../../types';
import FollowButton from '../FollowButton';
import { t } from '../i18n';
import IconButton, { iconButtonClasses } from '../ui/IconButton';
import { archiveCard } from '../board/archiveCard';
import Menu, { MenuItem } from '../ui/Menu';
import { toast } from '../ui/Toast';
import Tooltip from '../ui/Tooltip';
import CardAssigneesEditor from './CardAssigneesEditor';
import CardAttachments, { DropOverlay } from './CardAttachments';
import CardChecklist from './CardChecklist';
import CardCoverEditor from './CardCoverEditor';
import CardDescription from './CardDescription';
import CardDueDateEditor from './CardDueDateEditor';
import CardFollowers from './CardFollowers';
import CardLabelsEditor from './CardLabelsEditor';
import CardMoveMenu from './CardMoveMenu';
import CardTimeline from './CardTimeline';
import CardTitle from './CardTitle';
import useAttachmentUpload, { carriesFiles, filesOf } from './useAttachmentUpload';

interface CardPanelProps {
    board: Board;
    card: Card;
    columns: Column[];
    following: boolean;
    activities: Activity[];
    comments: Comment[];
    mentionable: User[];
    labels: Label[];
    assignable: User[];
    query: string;
    canEdit: boolean;
    canConfigure: boolean;
}

export default function CardPanel({
    board,
    card,
    columns,
    following,
    activities,
    comments,
    mentionable,
    labels,
    assignable,
    query,
    canEdit,
    canConfigure,
}: CardPanelProps) {
    const dialog = useRef<HTMLDialogElement>(null);
    const upload = useAttachmentUpload(card.id);
    const [dropping, setDropping] = useState(false);

    useEffect(() => {
        dialog.current?.showModal();
        // React never renders the `autofocus` attribute, so `showModal` would land on the first
        // control — the title, which then reads as a field, or a button, which pops its tooltip.
        // The panel itself takes the focus instead, and Tab walks into the header from there.
        dialog.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    }, []);

    const close = () => router.visit(`/boards/${board.id}${query}`, { preserveScroll: true });

    return (
        <dialog
            ref={dialog}
            aria-labelledby="card-title"
            onCancel={(event) => {
                event.preventDefault();
                // React passes the image viewer's own cancel up here too.
                if (event.target !== dialog.current) {
                    return;
                }
                close();
            }}
            // A click that lands on the dialog itself landed on the backdrop: the panel fills it.
            onClick={(event) => {
                if (event.target === dialog.current) {
                    close();
                }
            }}
            // `h-fit`, not `h-auto`: the browser lays a modal out with `inset: 0`, so an auto height
            // stretches the box to the whole `max-h` and leaves dead panel below the content.
            className="m-auto h-dvh max-h-dvh w-full max-w-full overflow-hidden rounded-none border-0 border-border
                bg-surface-overlay p-0 text-text shadow-lg backdrop:bg-surface-backdrop sm:h-fit sm:max-h-[88vh]
                sm:w-[calc(100%-2rem)] sm:max-w-[860px] sm:rounded-xl sm:border"
        >
            {/* The flex layout lives here: a display utility on the dialog would keep it visible when closed. */}
            <div
                data-autofocus
                tabIndex={-1}
                // Files dropped anywhere on the card, or an image pasted, are attached to it.
                onDragOver={(event) => {
                    if (canEdit && carriesFiles(event.dataTransfer)) {
                        event.preventDefault();
                        event.dataTransfer.dropEffect = 'copy';
                        setDropping(true);
                    }
                }}
                onDragLeave={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                        setDropping(false);
                    }
                }}
                onDrop={(event) => {
                    if (canEdit && carriesFiles(event.dataTransfer)) {
                        event.preventDefault();
                        setDropping(false);
                        upload.upload(filesOf(event.dataTransfer));
                    }
                }}
                onPaste={(event) => {
                    const files = filesOf(event.clipboardData);
                    if (canEdit && files.length > 0) {
                        event.preventDefault();
                        upload.upload(files);
                    }
                }}
                className="relative flex h-dvh flex-col outline-none sm:h-auto sm:max-h-[88vh]"
            >
                {dropping && <DropOverlay />}
                <header className="flex shrink-0 flex-col gap-2 border-b border-border px-4 py-3">
                    <div className="flex items-start gap-2">
                        <CardTitle card={card} canEdit={canEdit} />
                        <IconButton label={t('card.panel.close')} size="sm" align="end" onClick={close}>
                            <X aria-hidden="true" className="size-4" />
                        </IconButton>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                        <CardMoveMenu card={card} columns={columns} canEdit={canEdit} />
                        <div className="ml-auto flex items-center gap-1.5">
                            <FollowButton
                                href={`/cards/${card.id}/follow`}
                                following={following}
                                noun={t('card.followers.noun')}
                                subject={t('card.followers.subject')}
                                iconOnly
                                align="end"
                            />
                            <CardActions card={card} canEdit={canEdit} />
                        </div>
                    </div>
                </header>

                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row">
                    <div className="flex min-w-0 flex-1 flex-col gap-5 px-4 py-4">
                        {card.archived_at && (
                            <p
                                className="flex items-center gap-2 rounded-lg border border-warning-border
                                    bg-warning-soft px-3 py-2 text-sm text-warning-text"
                            >
                                <Archive aria-hidden="true" className="size-4 shrink-0" />
                                {t('card.panel.archived')}
                            </p>
                        )}

                        <CardDescription card={card} canEdit={canEdit} />
                        <CardChecklist card={card} canEdit={canEdit} />
                        <CardAttachments card={card} canEdit={canEdit} upload={upload} />
                        <CardTimeline
                            card={card}
                            comments={comments}
                            activities={activities}
                            mentionable={mentionable}
                        />
                    </div>

                    {/* On a phone the properties come first, as a list of rows: name on the left, value on the right. */}
                    <aside
                        aria-label={t('card.panel.properties')}
                        className="flex shrink-0 flex-col gap-4 border-t border-border bg-surface-sunken px-4 py-4
                            max-sm:order-first max-sm:gap-0 max-sm:divide-y max-sm:divide-border max-sm:border-t-0
                            max-sm:border-b max-sm:py-1 md:w-64 md:border-t-0 md:border-l
                            max-sm:[&>section]:grid max-sm:[&>section]:grid-cols-[7rem_minmax(0,1fr)]
                            max-sm:[&>section]:items-center max-sm:[&>section]:gap-x-2 max-sm:[&>section]:py-1
                            max-sm:[&>section>*:not(h3)]:col-start-2
                            max-sm:[&>section>*:not(h3)]:justify-self-start"
                    >
                        <CardAssigneesEditor card={card} assignable={assignable} canEdit={canEdit} />
                        <CardLabelsEditor
                            card={card}
                            boardId={board.id}
                            labels={labels}
                            canEdit={canEdit}
                            canCreate={canConfigure}
                        />
                        <CardDueDateEditor card={card} canEdit={canEdit} />
                        <CardCoverEditor card={card} canEdit={canEdit} />
                        <CardFollowers card={card} following={following} />
                    </aside>
                </div>
            </div>
        </dialog>
    );
}

function CardActions({ card, canEdit }: { card: Card; canEdit: boolean }) {
    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(new URL(`/cards/${card.id}`, window.location.origin).href);
            toast(t('card.panel.link_copied'), 'success');
        } catch {
            toast(t('card.panel.link_failed'));
        }
    };

    return (
        <Menu
            label={t('card.panel.actions', { card: card.title })}
            trigger={({ ref, open, toggle }) => (
                <Tooltip label={t('card.panel.more_actions')} align="end">
                    <button
                        ref={ref}
                        type="button"
                        onClick={toggle}
                        aria-expanded={open}
                        aria-haspopup="true"
                        aria-label={t('card.panel.more_actions_label')}
                        className={iconButtonClasses({ variant: 'secondary' })}
                    >
                        <MoreHorizontal aria-hidden="true" className="size-4" />
                    </button>
                </Tooltip>
            )}
        >
            {({ close }) => (
                <>
                    <MenuItem
                        onClick={() => {
                            close();
                            void copyLink();
                        }}
                    >
                        <Link2 aria-hidden="true" className="size-4 text-text-subtle" />
                        {t('card.panel.copy_link')}
                    </MenuItem>
                    {canEdit && !card.archived_at && (
                        <MenuItem
                            onClick={() => {
                                close();
                                archiveCard(card);
                            }}
                        >
                            <Archive aria-hidden="true" className="size-4 text-text-subtle" />
                            {t('common.archive')}
                        </MenuItem>
                    )}
                </>
            )}
        </Menu>
    );
}
