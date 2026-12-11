import { Form, Link, router, usePage } from '@inertiajs/react';
import { echoIsConfigured, useEcho } from '@laravel/echo-react';
import { useEffect, useRef, useState } from 'react';

import ActivityList from '../../components/ActivityList';
import AssigneeInitials from '../../components/AssigneeInitials';
import CardAttachments from '../../components/CardAttachments';
import CardComments from '../../components/CardComments';
import BoardFilters, { filterQuery, isFiltering } from '../../components/BoardFilters';
import DueDate, { dueOn } from '../../components/DueDate';
import LabelBadge from '../../components/LabelBadge';
import AppLayout from '../../layouts/AppLayout';
import type {
    Activity,
    Board,
    Card,
    CardFilters,
    ChecklistItem,
    Column,
    Comment,
    Label,
    User,
    Workspace,
} from '../../types';

interface Props {
    board: Board;
    workspace: Workspace;
    can_configure: boolean;
    can_archive: boolean;
    can_manage_cards: boolean;
    can_delete_cards: boolean;
    columns: Column[];
    archived_columns: Column[];
    cards: Card[];
    archived_cards: Card[];
    card: Card | null;
    following_board: boolean;
    following_card: boolean;
    activities: Activity[];
    comments: Comment[];
    mentionable: User[];
    labels: Label[];
    assignable: User[];
    filters: CardFilters;
}

export default function Show({
    board,
    workspace,
    can_configure,
    can_archive,
    can_manage_cards,
    can_delete_cards,
    columns,
    archived_columns,
    cards,
    archived_cards,
    card,
    following_board,
    following_card,
    activities,
    comments,
    mentionable,
    labels,
    assignable,
    filters,
}: Props) {
    const drag = useCardDrag(cards);
    const filtering = isFiltering(filters);
    const query = filterQuery(filters);

    return (
        <AppLayout>
            {echoIsConfigured() && <BoardUpdates board={board} query={query} />}
            <Link
                href={`/workspaces/${workspace.id}`}
                className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
            >
                ← {workspace.name}
            </Link>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-2xl font-semibold">{board.name}</h1>
                <div className="flex flex-wrap items-center gap-2">
                    <FollowButton
                        href={`/boards/${board.id}/follow`}
                        following={following_board}
                        noun="tablero"
                        subject="este tablero"
                    />
                    <Link
                        href={`/boards/${board.id}/activity`}
                        className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100"
                    >
                        Actividad
                    </Link>
                    {can_archive && !board.archived_at && (
                        <Link
                            href={`/boards/${board.id}/archive`}
                            method="post"
                            as="button"
                            onBefore={() => confirm(`¿Archivar el tablero «${board.name}»? Podrás restaurarlo.`)}
                            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100"
                        >
                            Archivar tablero
                        </Link>
                    )}
                    {can_configure && (
                        <Link
                            href={`/boards/${board.id}/edit`}
                            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100"
                        >
                            Configuración
                        </Link>
                    )}
                </div>
            </div>
            {board.archived_at && (
                <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                    Este tablero está archivado.
                    {can_archive && (
                        <Link
                            href={`/boards/${board.id}/archive`}
                            method="delete"
                            as="button"
                            className="font-medium underline hover:no-underline"
                        >
                            Restaurar tablero
                        </Link>
                    )}
                </p>
            )}

            {columns.length === 0 && !can_configure && (
                <p className="mt-6 text-zinc-600">Este tablero todavía no tiene columnas.</p>
            )}

            {columns.length > 0 && (
                <BoardFilters board={board} filters={filters} labels={labels} assignable={assignable} />
            )}

            {filtering && cards.length === 0 && (
                <p role="status" className="mt-4 text-zinc-600">
                    Ninguna tarjeta coincide con la búsqueda y los filtros.
                </p>
            )}
            {filtering && can_manage_cards && cards.length > 0 && (
                <p className="mt-2 text-sm text-zinc-600">Quita los filtros para mover tarjetas arrastrándolas.</p>
            )}

            <ol className="mt-6 flex snap-x gap-4 overflow-x-auto pb-4" aria-label="Columnas">
                {columns.map((column, index) => (
                    <li
                        key={column.id}
                        // `relative` holds the sr-only labels inside the scroller: loose, they widen the page.
                        className="relative flex w-72 shrink-0 snap-start flex-col rounded-lg border border-zinc-200 bg-zinc-100 p-3"
                    >
                        {can_configure ? (
                            <ColumnSettings column={column} index={index} isLast={index === columns.length - 1} />
                        ) : (
                            <h2 className="font-semibold">{column.name}</h2>
                        )}
                        <CardList
                            column={column}
                            cards={cards.filter((card) => card.column_id === column.id)}
                            labels={labels}
                            query={query}
                            drag={can_manage_cards && !filtering ? drag : null}
                        />
                        {can_manage_cards && <NewCardForm column={column} />}
                    </li>
                ))}
                {can_configure && (
                    <li className="relative w-72 shrink-0 snap-start">
                        <NewColumnForm board={board} />
                    </li>
                )}
            </ol>

            {archived_cards.length > 0 && (
                <ArchivedCards cards={archived_cards} canRestore={can_manage_cards} canDelete={can_delete_cards} />
            )}

            {can_configure && archived_columns.length > 0 && (
                <details className="mt-6">
                    <summary className="cursor-pointer text-sm font-medium text-zinc-600 hover:text-zinc-900">
                        Columnas archivadas ({archived_columns.length})
                    </summary>
                    <ul className="mt-3 max-w-md divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
                        {archived_columns.map((column) => (
                            <li key={column.id} className="flex items-center justify-between gap-4 px-4 py-2">
                                <span>{column.name}</span>
                                <Link
                                    href={`/columns/${column.id}/archive`}
                                    method="delete"
                                    as="button"
                                    preserveScroll
                                    className="text-sm font-medium text-zinc-700 hover:text-zinc-900"
                                >
                                    Restaurar
                                </Link>
                            </li>
                        ))}
                    </ul>
                </details>
            )}

            {card && (
                <CardPanel
                    key={card.id}
                    board={board}
                    card={card}
                    following={following_card}
                    activities={activities}
                    comments={comments}
                    mentionable={mentionable}
                    labels={labels}
                    assignable={assignable}
                    query={query}
                    canEdit={can_manage_cards}
                />
            )}
        </AppLayout>
    );
}

interface DropTarget {
    columnId: number;
    position: number;
}

interface CardDrag {
    dragged: Card | null;
    target: DropTarget | null;
    start: (card: Card) => void;
    over: (target: DropTarget) => void;
    drop: () => void;
    end: () => void;
}

function useCardDrag(cards: Card[]): CardDrag {
    const [dragged, setDragged] = useState<Card | null>(null);
    const [target, setTarget] = useState<DropTarget | null>(null);

    const end = () => {
        setDragged(null);
        setTarget(null);
    };

    const drop = () => {
        if (dragged && target && !isCurrentPlace(cards, dragged, target)) {
            router
                .optimistic<Props>((props) => ({
                    cards: moveCard(props.cards, dragged, target),
                }))
                .put(
                    `/cards/${dragged.id}/position`,
                    { column_id: target.columnId, position: target.position },
                    { preserveScroll: true },
                );
        }
        end();
    };

    return {
        dragged,
        target,
        start: setDragged,
        over: (next) => {
            if (next.columnId !== target?.columnId || next.position !== target.position) {
                setTarget(next);
            }
        },
        drop,
        end,
    };
}

function isCurrentPlace(cards: Card[], card: Card, target: DropTarget) {
    const column = cards.filter((other) => other.column_id === card.column_id);

    return target.columnId === card.column_id && column.indexOf(card) === target.position;
}

function moveCard(cards: Card[], card: Card, target: DropTarget): Card[] {
    const others = cards.filter((other) => other.id !== card.id);
    const column = others.filter((other) => other.column_id === target.columnId);
    const after = column[target.position - 1];
    const before = column[target.position];
    const index = before ? others.indexOf(before) : after ? others.indexOf(after) + 1 : others.length;

    return [...others.slice(0, index), { ...card, column_id: target.columnId }, ...others.slice(index)];
}

interface CardListProps {
    column: Column;
    cards: Card[];
    labels: Label[];
    query: string;
    drag: CardDrag | null;
}

function CardList({ column, cards, labels, query, drag }: CardListProps) {
    if (cards.length === 0 && !drag) {
        return null;
    }

    const others = cards.filter((card) => card.id !== drag?.dragged?.id);
    const target = drag?.dragged && drag.target?.columnId === column.id ? drag.target.position : null;

    return (
        <ol
            className={`mt-3 flex min-h-8 flex-col gap-2 rounded-md ${target !== null && others.length === 0 ? 'bg-sky-100' : ''}`}
            aria-label="Tarjetas"
            onDragOver={(event) => {
                if (!drag?.dragged) {
                    return;
                }
                event.preventDefault();
                if (event.target === event.currentTarget) {
                    drag.over({ columnId: column.id, position: others.length });
                }
            }}
            onDrop={(event) => {
                event.preventDefault();
                drag?.drop();
            }}
        >
            {cards.map((card) => {
                const index = others.indexOf(card);
                const lineAbove = target !== null && index !== -1 && index === target;
                const lineBelow =
                    target !== null && index !== -1 && index === others.length - 1 && target === others.length;

                return (
                    <li
                        key={card.id}
                        draggable={drag !== null}
                        onDragStart={(event) => {
                            event.dataTransfer.effectAllowed = 'move';
                            event.dataTransfer.setData('text/plain', card.title);
                            drag?.start(card);
                        }}
                        onDragEnd={() => drag?.end()}
                        onDragOver={(event) => {
                            if (!drag?.dragged) {
                                return;
                            }
                            event.preventDefault();
                            event.stopPropagation();
                            if (index === -1) {
                                return;
                            }
                            const box = event.currentTarget.getBoundingClientRect();
                            const below = event.clientY > box.top + box.height / 2;
                            drag.over({
                                columnId: column.id,
                                position: below ? index + 1 : index,
                            });
                        }}
                        className={[
                            'relative',
                            drag?.dragged?.id === card.id ? 'opacity-40' : '',
                            lineAbove
                                ? 'before:absolute before:inset-x-0 before:-top-1.5 before:h-0.5 before:bg-sky-500'
                                : '',
                            lineBelow
                                ? 'after:absolute after:inset-x-0 after:-bottom-1.5 after:h-0.5 after:bg-sky-500'
                                : '',
                        ].join(' ')}
                    >
                        <Link
                            href={`/cards/${card.id}${query}`}
                            preserveScroll
                            draggable={false}
                            className={`flex items-start gap-2 rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm shadow-sm hover:border-zinc-400 ${drag ? 'cursor-grab' : ''}`}
                        >
                            {drag && (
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
                    </li>
                );
            })}
        </ol>
    );
}

function NewCardForm({ column }: { column: Column }) {
    const formName = `new-card-${column.id}`;

    return (
        <Form
            action={`/columns/${column.id}/cards`}
            method="post"
            errorBag={formName}
            options={{ preserveScroll: true }}
            resetOnSuccess
            className="mt-3 flex flex-col gap-2"
        >
            {({ errors, processing }) => (
                <>
                    <input type="hidden" name="_form" value={formName} />
                    <label htmlFor={`${formName}-title`} className="sr-only">
                        Título de la nueva tarjeta en {column.name}
                    </label>
                    <input
                        id={`${formName}-title`}
                        name="title"
                        required
                        maxLength={255}
                        placeholder="Añadir una tarjeta…"
                        className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm"
                    />
                    {errors.title && <p className="text-sm text-red-600">{errors.title}</p>}
                    <button
                        type="submit"
                        disabled={processing}
                        className="self-start rounded-md bg-zinc-900 px-3 py-1 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                    >
                        Añadir tarjeta
                    </button>
                </>
            )}
        </Form>
    );
}

function CardLabels({ card, labels }: { card: Card; labels: Label[] }) {
    const onCard = labelsOf(card, labels);
    if (onCard.length === 0) {
        return null;
    }

    return (
        <span className="flex flex-wrap gap-1">
            {onCard.map((label) => (
                <LabelBadge key={label.id} label={label} />
            ))}
        </span>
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

function labelsOf(card: Card, labels: Label[]): Label[] {
    return labels.filter((label) => card.labels?.some((onCard) => onCard.id === label.id));
}

interface FollowButtonProps {
    href: string;
    following: boolean;
    noun: string;
    subject: string;
}

function FollowButton({ href, following, noun, subject }: FollowButtonProps) {
    return (
        <Link
            href={href}
            method={following ? 'delete' : 'post'}
            as="button"
            preserveScroll
            title={
                following ? `Dejarás de recibir avisos de ${subject}` : `Recibirás avisos de los cambios de ${subject}`
            }
            className={`rounded-md border px-3 py-1.5 text-sm font-medium ${
                following
                    ? 'border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100'
                    : 'border-zinc-300 hover:bg-zinc-100'
            }`}
        >
            {following ? `Dejar de seguir ${noun}` : `Seguir ${noun}`}
        </Link>
    );
}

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

function CardPanel({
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

function CardEditForm({ card }: { card: Card }) {
    const stored = { title: card.title, description: card.description ?? '' };
    const [draft, setDraft] = useState(stored);
    const [shown, setShown] = useState(stored);

    // The stored card changed, here or over Reverb: show its new text instead of the old draft.
    if (shown.title !== stored.title || shown.description !== stored.description) {
        setShown(stored);
        setDraft(stored);
    }

    return (
        <Form
            action={`/cards/${card.id}`}
            method="put"
            options={{ preserveScroll: true }}
            className="mt-4 flex flex-col gap-3"
        >
            {({ errors, processing, recentlySuccessful }) => (
                <>
                    <label htmlFor="card-title-input" className="text-sm font-medium">
                        Título
                    </label>
                    <input
                        id="card-title-input"
                        name="title"
                        value={draft.title}
                        onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                        required
                        maxLength={255}
                        className="rounded-md border border-zinc-300 px-2 py-1"
                    />
                    {errors.title && <p className="text-sm text-red-600">{errors.title}</p>}
                    <label htmlFor="card-description" className="text-sm font-medium">
                        Descripción
                    </label>
                    <textarea
                        id="card-description"
                        name="description"
                        value={draft.description}
                        onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                        rows={6}
                        maxLength={10000}
                        className="rounded-md border border-zinc-300 px-2 py-1"
                    />
                    {errors.description && <p className="text-sm text-red-600">{errors.description}</p>}
                    <div className="flex items-center gap-3">
                        <button
                            type="submit"
                            disabled={processing}
                            className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                        >
                            Guardar
                        </button>
                        {recentlySuccessful && <p className="text-sm text-zinc-600">Guardado.</p>}
                    </div>
                </>
            )}
        </Form>
    );
}

function ArchivedCards({ cards, canRestore, canDelete }: { cards: Card[]; canRestore: boolean; canDelete: boolean }) {
    const { errors } = usePage().props;

    return (
        <details className="mt-6">
            <summary className="cursor-pointer text-sm font-medium text-zinc-600 hover:text-zinc-900">
                Tarjetas archivadas ({cards.length})
            </summary>
            {errors.card && <p className="mt-2 text-sm text-red-600">{errors.card}</p>}
            <ul className="mt-3 max-w-md divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
                {cards.map((card) => (
                    <li key={card.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2">
                        <span className="flex min-w-0 flex-col">
                            <Link href={`/cards/${card.id}`} preserveScroll className="hover:underline">
                                {card.title}
                            </Link>
                            <span className="text-sm text-zinc-600">
                                {card.column?.name}
                                {card.column?.archived_at && ' (columna archivada)'}
                            </span>
                        </span>
                        <span className="flex gap-3 text-sm font-medium">
                            {canRestore && !card.column?.archived_at && (
                                <Link
                                    href={`/cards/${card.id}/archive`}
                                    method="delete"
                                    as="button"
                                    preserveScroll
                                    aria-label={`Restaurar: ${card.title}`}
                                    className="text-zinc-700 hover:text-zinc-900"
                                >
                                    Restaurar
                                </Link>
                            )}
                            {canDelete && (
                                <Link
                                    href={`/cards/${card.id}`}
                                    method="delete"
                                    as="button"
                                    preserveScroll
                                    onBefore={() =>
                                        confirm(`¿Eliminar «${card.title}» para siempre? No se puede deshacer.`)
                                    }
                                    aria-label={`Eliminar definitivamente: ${card.title}`}
                                    className="text-red-700 hover:text-red-900"
                                >
                                    Eliminar
                                </Link>
                            )}
                        </span>
                    </li>
                ))}
            </ul>
        </details>
    );
}

function ColumnSettings({ column, index, isLast }: { column: Column; index: number; isLast: boolean }) {
    const [renaming, setRenaming] = useState(false);

    return (
        <>
            {renaming ? (
                <Form
                    action={`/columns/${column.id}`}
                    method="put"
                    errorBag={`column-${column.id}`}
                    options={{ preserveScroll: true }}
                    onSuccess={() => setRenaming(false)}
                    className="flex flex-col gap-2"
                >
                    {({ errors, processing }) => (
                        <>
                            <input type="hidden" name="_form" value={`column-${column.id}`} />
                            <label htmlFor={`column-${column.id}-name`} className="sr-only">
                                Nombre de la columna
                            </label>
                            <input
                                id={`column-${column.id}-name`}
                                name="name"
                                defaultValue={column.name}
                                required
                                maxLength={255}
                                autoFocus
                                className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm"
                            />
                            {errors.name && <p className="text-sm text-red-600">{errors.name}</p>}
                            <div className="flex gap-2">
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="rounded-md bg-zinc-900 px-3 py-1 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                                >
                                    Guardar
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setRenaming(false)}
                                    className="px-2 py-1 text-sm text-zinc-600 hover:text-zinc-900"
                                >
                                    Cancelar
                                </button>
                            </div>
                        </>
                    )}
                </Form>
            ) : (
                <h2 className="font-semibold">{column.name}</h2>
            )}

            <div className="mt-2 flex flex-wrap items-center gap-1 text-sm">
                <MoveButton column={column} position={index - 1} disabled={index === 0} label="Mover a la izquierda">
                    ←
                </MoveButton>
                <MoveButton column={column} position={index + 1} disabled={isLast} label="Mover a la derecha">
                    →
                </MoveButton>
                {!renaming && (
                    <button
                        type="button"
                        onClick={() => setRenaming(true)}
                        className="rounded px-2 py-1 font-medium text-zinc-700 hover:bg-zinc-200"
                    >
                        Renombrar
                    </button>
                )}
                <Link
                    href={`/columns/${column.id}/archive`}
                    method="post"
                    as="button"
                    preserveScroll
                    className="rounded px-2 py-1 font-medium text-zinc-700 hover:bg-zinc-200"
                >
                    Archivar
                </Link>
            </div>
        </>
    );
}

interface MoveButtonProps {
    column: Column;
    position: number;
    disabled: boolean;
    label: string;
    children: string;
}

function MoveButton({ column, position, disabled, label, children }: MoveButtonProps) {
    return (
        <Link
            href={`/columns/${column.id}/position`}
            method="put"
            data={{ position }}
            as="button"
            preserveScroll
            disabled={disabled}
            aria-label={`${label}: ${column.name}`}
            className="rounded px-2 py-1 font-medium text-zinc-700 hover:bg-zinc-200 disabled:opacity-30 disabled:hover:bg-transparent"
        >
            {children}
        </Link>
    );
}

function NewColumnForm({ board }: { board: Board }) {
    return (
        <Form
            action={`/boards/${board.id}/columns`}
            method="post"
            errorBag="new-column"
            options={{ preserveScroll: true }}
            resetOnSuccess
            className="flex flex-col gap-2 rounded-lg border border-dashed border-zinc-300 p-3"
        >
            {({ errors, processing }) => (
                <>
                    <input type="hidden" name="_form" value="new-column" />
                    <label htmlFor="new-column-name" className="text-sm font-medium">
                        Nueva columna
                    </label>
                    <input
                        id="new-column-name"
                        name="name"
                        required
                        maxLength={255}
                        placeholder="Nombre de la columna"
                        className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm"
                    />
                    {errors.name && <p className="text-sm text-red-600">{errors.name}</p>}
                    <button
                        type="submit"
                        disabled={processing}
                        className="self-start rounded-md bg-zinc-900 px-3 py-1 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                    >
                        Añadir columna
                    </button>
                </>
            )}
        </Form>
    );
}

function CardLabelsEditor({ card, labels, canEdit }: { card: Card; labels: Label[]; canEdit: boolean }) {
    const onCard = labelsOf(card, labels);
    const available = labels.filter((label) => !onCard.includes(label));

    if (!canEdit) {
        return onCard.length > 0 ? (
            <div className="mt-2">
                <CardLabels card={card} labels={labels} />
            </div>
        ) : null;
    }

    return (
        <section aria-labelledby="card-labels-title" className="mt-2">
            <h3 id="card-labels-title" className="text-sm font-medium">
                Etiquetas
            </h3>
            {onCard.length > 0 && (
                <ul className="mt-1 flex flex-wrap gap-2">
                    {onCard.map((label) => (
                        <li key={label.id} className="flex items-center gap-1">
                            <LabelBadge label={label} />
                            <Link
                                href={`/cards/${card.id}/labels/${label.id}`}
                                method="delete"
                                as="button"
                                preserveScroll
                                aria-label={`Quitar la etiqueta ${label.name}`}
                                className="rounded px-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                            >
                                ✕
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
            {labels.length === 0 ? (
                <p className="mt-1 text-sm text-zinc-600">Este tablero todavía no tiene etiquetas.</p>
            ) : (
                available.length > 0 && (
                    <Form
                        action={`/cards/${card.id}/labels`}
                        method="post"
                        options={{ preserveScroll: true }}
                        className="mt-2 flex items-center gap-2"
                    >
                        {({ errors, processing }) => (
                            <>
                                <label htmlFor="card-label-id" className="sr-only">
                                    Etiqueta para añadir
                                </label>
                                <select
                                    id="card-label-id"
                                    name="label_id"
                                    className="rounded-md border border-zinc-300 px-2 py-1 text-sm"
                                >
                                    {available.map((label) => (
                                        <option key={label.id} value={label.id}>
                                            {label.name}
                                        </option>
                                    ))}
                                </select>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="rounded-md border border-zinc-300 px-3 py-1 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
                                >
                                    Añadir etiqueta
                                </button>
                                {errors.label_id && <p className="text-sm text-red-600">{errors.label_id}</p>}
                            </>
                        )}
                    </Form>
                )
            )}
        </section>
    );
}

function CardAssigneesEditor({ card, assignable, canEdit }: { card: Card; assignable: User[]; canEdit: boolean }) {
    const assignees = card.assignees ?? [];
    const available = assignable.filter((user) => !assignees.some((assignee) => assignee.id === user.id));

    if (!canEdit && assignees.length === 0) {
        return null;
    }

    return (
        <section aria-labelledby="card-assignees-title" className="mt-4">
            <h3 id="card-assignees-title" className="text-sm font-medium">
                Responsables
            </h3>
            {assignees.length === 0 ? (
                <p className="mt-1 text-sm text-zinc-600">Nadie tiene asignada esta tarjeta.</p>
            ) : (
                <ul className="mt-1 flex flex-wrap gap-2">
                    {assignees.map((assignee) => (
                        <li
                            key={assignee.id}
                            className="flex items-center gap-1 rounded-full bg-zinc-100 py-0.5 pr-1 pl-2 text-sm"
                        >
                            {assignee.name}
                            {canEdit && (
                                <Link
                                    href={`/cards/${card.id}/assignees/${assignee.id}`}
                                    method="delete"
                                    as="button"
                                    preserveScroll
                                    aria-label={`Quitar a ${assignee.name}`}
                                    className="rounded-full px-1 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900"
                                >
                                    ✕
                                </Link>
                            )}
                        </li>
                    ))}
                </ul>
            )}
            {canEdit && available.length > 0 && (
                <Form
                    action={`/cards/${card.id}/assignees`}
                    method="post"
                    options={{ preserveScroll: true }}
                    className="mt-2 flex flex-wrap items-center gap-2"
                >
                    {({ errors, processing }) => (
                        <>
                            <label htmlFor="card-assignee-id" className="sr-only">
                                Persona para asignar
                            </label>
                            <select
                                id="card-assignee-id"
                                name="user_id"
                                className="rounded-md border border-zinc-300 px-2 py-1 text-sm"
                            >
                                {available.map((user) => (
                                    <option key={user.id} value={user.id}>
                                        {user.name}
                                    </option>
                                ))}
                            </select>
                            <button
                                type="submit"
                                disabled={processing}
                                className="rounded-md border border-zinc-300 px-3 py-1 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
                            >
                                Asignar
                            </button>
                            {errors.user_id && <p className="text-sm text-red-600">{errors.user_id}</p>}
                        </>
                    )}
                </Form>
            )}
        </section>
    );
}

function CardDueDateEditor({ card, canEdit }: { card: Card; canEdit: boolean }) {
    const date = dueOn(card);

    if (!canEdit && !date) {
        return null;
    }

    return (
        <section aria-labelledby="card-due-title" className="mt-4">
            <h3 id="card-due-title" className="text-sm font-medium">
                Vencimiento
            </h3>
            {date && (
                <div className="mt-1">
                    <DueDate card={card} />
                </div>
            )}
            {canEdit && (
                <Form
                    // The stored date changed, here or over Reverb: remount so the field shows it.
                    key={date ?? ''}
                    action={`/cards/${card.id}/due-date`}
                    method="put"
                    options={{ preserveScroll: true }}
                    className="mt-2 flex flex-wrap items-center gap-2"
                >
                    {({ errors, processing }) => (
                        <>
                            <label htmlFor="card-due-on" className="sr-only">
                                Fecha de vencimiento
                            </label>
                            <input
                                id="card-due-on"
                                type="date"
                                name="due_on"
                                defaultValue={date ?? ''}
                                required
                                className="rounded-md border border-zinc-300 px-2 py-1 text-sm"
                            />
                            <button
                                type="submit"
                                disabled={processing}
                                className="rounded-md border border-zinc-300 px-3 py-1 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
                            >
                                Guardar fecha
                            </button>
                            {date && (
                                <Link
                                    href={`/cards/${card.id}/due-date`}
                                    method="delete"
                                    as="button"
                                    preserveScroll
                                    className="px-2 py-1 text-sm text-zinc-600 hover:text-zinc-900"
                                >
                                    Quitar fecha
                                </Link>
                            )}
                            {errors.due_on && <p className="w-full text-sm text-red-600">{errors.due_on}</p>}
                        </>
                    )}
                </Form>
            )}
        </section>
    );
}

function CardChecklist({ card, canEdit }: { card: Card; canEdit: boolean }) {
    const items = card.checklist_items ?? [];
    const done = items.filter((item) => item.done).length;

    if (!canEdit && items.length === 0) {
        return null;
    }

    return (
        <section aria-labelledby="card-checklist-title" className="mt-4">
            <div className="flex items-center justify-between gap-2">
                <h3 id="card-checklist-title" className="text-sm font-medium">
                    Checklist
                </h3>
                {items.length > 0 && (
                    <span className="text-sm text-zinc-600">
                        {done}/{items.length}
                    </span>
                )}
            </div>
            {items.length > 0 && (
                <progress
                    value={done}
                    max={items.length}
                    aria-label="Progreso de la checklist"
                    className="mt-1 h-1.5 w-full overflow-hidden rounded-full accent-green-600"
                />
            )}
            {items.length === 0 ? (
                <p className="mt-1 text-sm text-zinc-600">Esta tarjeta todavía no tiene checklist.</p>
            ) : (
                <ul className="mt-2 flex flex-col gap-1">
                    {items.map((item, index) => (
                        <ChecklistRow
                            key={item.id}
                            item={item}
                            index={index}
                            isLast={index === items.length - 1}
                            canEdit={canEdit}
                        />
                    ))}
                </ul>
            )}
            {canEdit && <NewChecklistItemForm card={card} />}
        </section>
    );
}

interface ChecklistRowProps {
    item: ChecklistItem;
    index: number;
    isLast: boolean;
    canEdit: boolean;
}

function ChecklistRow({ item, index, isLast, canEdit }: ChecklistRowProps) {
    const [editing, setEditing] = useState(false);
    const checkboxId = `checklist-item-${item.id}-done`;

    const toggle = () => {
        const done = !item.done;
        const mark = (items?: ChecklistItem[]) =>
            items?.map((other) => (other.id === item.id ? { ...other, done } : other));
        const request = router.optimistic<Props>((props) => ({
            card: props.card && { ...props.card, checklist_items: mark(props.card.checklist_items) },
            cards: props.cards.map((card) =>
                card.id === item.card_id ? { ...card, checklist_items: mark(card.checklist_items) } : card,
            ),
        }));
        const url = `/checklist-items/${item.id}/completion`;

        if (done) {
            request.post(url, {}, { preserveScroll: true });
        } else {
            request.delete(url, { preserveScroll: true });
        }
    };

    if (editing) {
        return (
            <li>
                <Form
                    action={`/checklist-items/${item.id}`}
                    method="put"
                    errorBag={`checklist-item-${item.id}`}
                    options={{ preserveScroll: true }}
                    onSuccess={() => setEditing(false)}
                    className="flex flex-wrap items-center gap-2"
                >
                    {({ errors, processing }) => (
                        <>
                            <input type="hidden" name="_form" value={`checklist-item-${item.id}`} />
                            <label htmlFor={`checklist-item-${item.id}-text`} className="sr-only">
                                Texto del elemento
                            </label>
                            <input
                                id={`checklist-item-${item.id}-text`}
                                name="text"
                                defaultValue={item.text}
                                required
                                maxLength={255}
                                autoFocus
                                className="min-w-0 flex-1 rounded-md border border-zinc-300 px-2 py-1 text-sm"
                            />
                            <button
                                type="submit"
                                disabled={processing}
                                className="rounded-md bg-zinc-900 px-3 py-1 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                            >
                                Guardar
                            </button>
                            <button
                                type="button"
                                onClick={() => setEditing(false)}
                                className="px-2 py-1 text-sm text-zinc-600 hover:text-zinc-900"
                            >
                                Cancelar
                            </button>
                            {errors.text && <p className="w-full text-sm text-red-600">{errors.text}</p>}
                        </>
                    )}
                </Form>
            </li>
        );
    }

    return (
        <li className="group flex items-center gap-2 rounded px-1 py-0.5 hover:bg-zinc-50">
            <input
                id={checkboxId}
                type="checkbox"
                checked={item.done}
                disabled={!canEdit}
                onChange={toggle}
                className="size-4 accent-green-600"
            />
            <label
                htmlFor={checkboxId}
                className={`flex-1 text-sm ${item.done ? 'text-zinc-500 line-through' : 'text-zinc-900'}`}
            >
                {item.text}
            </label>
            {canEdit && (
                <span className="flex items-center gap-0.5 text-sm">
                    <ChecklistMoveButton item={item} position={index - 1} disabled={index === 0} label="Subir">
                        ↑
                    </ChecklistMoveButton>
                    <ChecklistMoveButton item={item} position={index + 1} disabled={isLast} label="Bajar">
                        ↓
                    </ChecklistMoveButton>
                    <button
                        type="button"
                        onClick={() => setEditing(true)}
                        aria-label={`Editar: ${item.text}`}
                        className="rounded px-1.5 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900"
                    >
                        Editar
                    </button>
                    <Link
                        href={`/checklist-items/${item.id}`}
                        method="delete"
                        as="button"
                        preserveScroll
                        aria-label={`Eliminar: ${item.text}`}
                        className="rounded px-1.5 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900"
                    >
                        ✕
                    </Link>
                </span>
            )}
        </li>
    );
}

interface ChecklistMoveButtonProps {
    item: ChecklistItem;
    position: number;
    disabled: boolean;
    label: string;
    children: string;
}

function ChecklistMoveButton({ item, position, disabled, label, children }: ChecklistMoveButtonProps) {
    return (
        <Link
            href={`/checklist-items/${item.id}/position`}
            method="put"
            data={{ position }}
            as="button"
            preserveScroll
            disabled={disabled}
            aria-label={`${label}: ${item.text}`}
            className="rounded px-1.5 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900 disabled:opacity-30 disabled:hover:bg-transparent"
        >
            {children}
        </Link>
    );
}

function NewChecklistItemForm({ card }: { card: Card }) {
    return (
        <Form
            action={`/cards/${card.id}/checklist-items`}
            method="post"
            errorBag="new-checklist-item"
            options={{ preserveScroll: true }}
            resetOnSuccess
            className="mt-2 flex flex-wrap items-center gap-2"
        >
            {({ errors, processing }) => (
                <>
                    <input type="hidden" name="_form" value="new-checklist-item" />
                    <label htmlFor="new-checklist-item-text" className="sr-only">
                        Nuevo elemento de la checklist
                    </label>
                    <input
                        id="new-checklist-item-text"
                        name="text"
                        required
                        maxLength={255}
                        placeholder="Añadir un elemento"
                        className="min-w-0 flex-1 rounded-md border border-zinc-300 px-2 py-1 text-sm"
                    />
                    <button
                        type="submit"
                        disabled={processing}
                        className="rounded-md border border-zinc-300 px-3 py-1 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
                    >
                        Añadir
                    </button>
                    {errors.text && <p className="w-full text-sm text-red-600">{errors.text}</p>}
                </>
            )}
        </Form>
    );
}

function BoardUpdates({ board, query }: { board: Board; query: string }) {
    const reload = () =>
        router.reload({
            only: ['columns', 'archived_columns', 'cards', 'archived_cards', 'card', 'activities', 'comments'],
        });

    useEcho(
        `boards.${board.id}`,
        ['CardCreated', 'CardMoved', 'CardArchived', 'CardRestored', 'CardUpdated', 'ColumnsChanged'],
        reload,
    );
    useEcho<{ card_id: number }>(`boards.${board.id}`, 'CardDeleted', ({ card_id }) => {
        // The open card's own URL is now a 404, so it cannot be reloaded.
        if (window.location.pathname === `/cards/${card_id}`) {
            router.visit(`/boards/${board.id}${query}`);
        } else {
            reload();
        }
    });

    return null;
}
