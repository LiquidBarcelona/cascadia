import { Link, router } from '@inertiajs/react';
import { Archive, X } from 'lucide-react';
import { useEffect, useRef } from 'react';

import type { Activity, Board, Card, Comment, Label, User } from '../../types';
import ActivityList from '../ActivityList';
import FollowButton from '../FollowButton';
import { buttonClasses } from '../ui/Button';
import IconButton from '../ui/IconButton';
import CardAssigneesEditor from './CardAssigneesEditor';
import CardAttachments from './CardAttachments';
import CardChecklist from './CardChecklist';
import CardComments from './CardComments';
import CardDueDateEditor from './CardDueDateEditor';
import CardEditForm from './CardEditForm';
import CardLabelsEditor from './CardLabelsEditor';

interface CardPanelProps {
    board: Board;
    card: Card;
    following: boolean;
    activities: Activity[];
    comments: Comment[];
    mentionable: User[];
    labels: Label[];
    assignable: User[];
    query: string;
    canEdit: boolean;
}

export default function CardPanel({
    board,
    card,
    following,
    activities,
    comments,
    mentionable,
    labels,
    assignable,
    query,
    canEdit,
}: CardPanelProps) {
    const dialog = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        dialog.current?.showModal();
    }, []);

    const close = () => router.visit(`/boards/${board.id}${query}`, { preserveScroll: true });

    return (
        <dialog
            ref={dialog}
            aria-labelledby="card-title"
            onCancel={(event) => {
                event.preventDefault();
                close();
            }}
            className="m-auto max-h-[88vh] w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-xl border
                border-border bg-surface-overlay p-0 text-text shadow-lg backdrop:bg-surface-backdrop"
        >
            {/* The flex layout lives here: a display utility on the dialog would keep it visible when closed. */}
            <div className="flex max-h-[88vh] flex-col">
                <header className="border-b border-border px-4 py-2.5">
                    <div className="flex items-start gap-2">
                        <h2
                            id="card-title"
                            className={canEdit ? 'sr-only' : 'min-w-0 flex-1 font-semibold break-words'}
                        >
                            {card.title}
                        </h2>
                        {canEdit && (
                            // The `h2` above already carries the title: this one only repeats it on screen.
                            <span
                                aria-hidden="true"
                                className="min-w-0 flex-1 text-sm font-medium break-words text-text-muted"
                            >
                                {card.title}
                            </span>
                        )}
                        <IconButton label="Cerrar tarjeta" size="sm" align="end" onClick={close}>
                            <X aria-hidden="true" className="size-4" />
                        </IconButton>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <FollowButton
                            href={`/cards/${card.id}/follow`}
                            following={following}
                            noun="tarjeta"
                            subject="esta tarjeta"
                        />
                        {!card.archived_at && canEdit && (
                            <Link
                                href={`/cards/${card.id}/archive`}
                                method="post"
                                as="button"
                                preserveScroll
                                className={buttonClasses({ size: 'sm' })}
                            >
                                <Archive aria-hidden="true" className="size-3.5" />
                                Archivar
                            </Link>
                        )}
                    </div>
                </header>

                <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
                    {card.archived_at && (
                        <p
                            className="mb-4 flex items-center gap-2 rounded-lg border border-warning-border
                                bg-warning-soft px-3 py-2 text-sm text-warning-text"
                        >
                            <Archive aria-hidden="true" className="size-4 shrink-0" />
                            Esta tarjeta está archivada y no aparece en el tablero.
                        </p>
                    )}

                    <CardLabelsEditor card={card} labels={labels} canEdit={canEdit} />
                    <CardAssigneesEditor card={card} assignable={assignable} canEdit={canEdit} />
                    <CardDueDateEditor card={card} canEdit={canEdit} />
                    <CardChecklist card={card} canEdit={canEdit} />
                    <CardAttachments card={card} canEdit={canEdit} />

                    {canEdit ? (
                        <CardEditForm card={card} />
                    ) : (
                        <p className="mt-4 text-sm whitespace-pre-line text-text-muted">
                            {card.description ?? 'Esta tarjeta no tiene descripción.'}
                        </p>
                    )}

                    <CardComments card={card} comments={comments} mentionable={mentionable} />

                    <section aria-labelledby="card-activity" className="mt-6 border-t border-border pt-4">
                        <h3 id="card-activity" className="mb-3 text-sm font-medium">
                            Actividad
                        </h3>
                        {activities.length === 0 ? (
                            <p className="text-sm text-text-muted">Todavía no hay actividad en esta tarjeta.</p>
                        ) : (
                            <ActivityList activities={activities} />
                        )}
                    </section>
                </div>
            </div>
        </dialog>
    );
}
