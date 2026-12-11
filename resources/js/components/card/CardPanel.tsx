import { Link, router } from '@inertiajs/react';
import { useEffect, useRef } from 'react';

import type { Activity, Board, Card, Comment, Label, User } from '../../types';
import ActivityList from '../ActivityList';
import FollowButton from '../FollowButton';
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
            className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-lg p-6 shadow-xl backdrop:bg-zinc-900/40"
        >
            <div className="flex items-start justify-between gap-4">
                <h2 id="card-title" className={canEdit ? 'sr-only' : 'text-xl font-semibold'}>
                    {card.title}
                </h2>
                <button
                    type="button"
                    onClick={close}
                    aria-label="Cerrar tarjeta"
                    className="ml-auto rounded px-2 py-1 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                >
                    ✕
                </button>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2">
                <FollowButton
                    href={`/cards/${card.id}/follow`}
                    following={following}
                    noun="tarjeta"
                    subject="esta tarjeta"
                />
                {card.archived_at ? (
                    <p className="rounded-md bg-amber-100 px-3 py-2 text-sm text-amber-900">
                        Esta tarjeta está archivada y no aparece en el tablero.
                    </p>
                ) : (
                    canEdit && (
                        <Link
                            href={`/cards/${card.id}/archive`}
                            method="post"
                            as="button"
                            preserveScroll
                            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-50"
                        >
                            Archivar tarjeta
                        </Link>
                    )
                )}
            </div>

            <CardLabelsEditor card={card} labels={labels} canEdit={canEdit} />
            <CardAssigneesEditor card={card} assignable={assignable} canEdit={canEdit} />
            <CardDueDateEditor card={card} canEdit={canEdit} />
            <CardChecklist card={card} canEdit={canEdit} />
            <CardAttachments card={card} canEdit={canEdit} />

            {canEdit ? (
                <CardEditForm card={card} />
            ) : (
                <p className="mt-4 whitespace-pre-line text-zinc-700">
                    {card.description ?? 'Esta tarjeta no tiene descripción.'}
                </p>
            )}

            <CardComments card={card} comments={comments} mentionable={mentionable} />

            <section aria-labelledby="card-activity" className="mt-6 border-t border-zinc-200 pt-4">
                <h3 id="card-activity" className="mb-3 text-sm font-medium">
                    Actividad
                </h3>
                {activities.length === 0 ? (
                    <p className="text-sm text-zinc-600">Todavía no hay actividad en esta tarjeta.</p>
                ) : (
                    <ActivityList activities={activities} />
                )}
            </section>
        </dialog>
    );
}
