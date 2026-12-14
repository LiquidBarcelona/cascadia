import {
    closestCenter,
    getFirstCollision,
    KeyboardSensor,
    MeasuringStrategy,
    MouseSensor,
    pointerWithin,
    rectIntersection,
    TouchSensor,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import type {
    Active,
    Announcements,
    CollisionDetection,
    DndContextProps,
    DragCancelEvent,
    DragEndEvent,
    DragOverEvent,
    DragStartEvent,
    DroppableContainer,
    KeyboardCoordinateGetter,
    Over,
    ScreenReaderInstructions,
    UniqueIdentifier,
} from '@dnd-kit/core';
import { router } from '@inertiajs/react';
import { useCallback, useMemo, useRef, useState } from 'react';

import type { Card, Column } from '../../types';
import { t } from '../i18n';
import { ACTION_ERRORS, onFailure, toast } from '../ui/Toast';
import { isPending } from './CardComposer';
import { cardListItemId, cardsOf, columnItemId, dataOf, gripId, placeCard, placeColumn, positionOf } from './dragItems';

const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

// @dnd-kit remembers a sensor by the identity of its options, and hands every draggable new
// listeners when they change. Written inline they would be new on each render, which would
// redraw all five hundred tiles every time the board redraws, so they are written once.
const BY_MOUSE = { activationConstraint: { distance: 6 } };
/** A long press picks the card up; a shorter touch still scrolls the board. */
const BY_TOUCH = { activationConstraint: { delay: 250, tolerance: 8 } };

interface Options {
    cards: Card[];
    columns: Column[];
    /** Members on an unfiltered board; observers and filtered boards move nothing. */
    canMoveCards: boolean;
    /** Board admins only. */
    canMoveColumns: boolean;
    /** The columns showing their cards: a collapsed one takes no drops. */
    openColumnIds: number[];
}

type Picked = { kind: 'card'; id: number } | { kind: 'column'; id: number };

interface Arrangement {
    cards: Card[];
    columns: Column[];
}

export interface BoardDrag {
    /** The board as it looks right now, with the dragged item already in the slot it would land in. */
    cards: Card[];
    columns: Column[];
    activeCard: Card | null;
    activeColumn: Column | null;
    canMoveCards: boolean;
    canMoveColumns: boolean;
    /** For the `DragOverlay`: `null` turns the drop animation off. */
    dropAnimation: null | undefined;
    context: Pick<
        DndContextProps,
        | 'sensors'
        | 'collisionDetection'
        | 'accessibility'
        | 'measuring'
        | 'autoScroll'
        | 'onDragStart'
        | 'onDragOver'
        | 'onDragEnd'
        | 'onDragCancel'
    >;
}

/**
 * Pointer, touch and keyboard moves for cards and columns, on top of @dnd-kit.
 *
 * While a drag lasts the board is rendered from a local arrangement instead of
 * the page props, so the gap the card will fall into opens as it travels and
 * the other cards slide aside. The server only hears about the move once, when
 * the item is dropped somewhere new, as an optimistic request that Inertia
 * rolls back by itself if the move is refused.
 */
export default function useBoardDrag({
    cards,
    columns,
    canMoveCards,
    canMoveColumns,
    openColumnIds,
}: Options): BoardDrag {
    const [picked, setPicked] = useState<Picked | null>(null);
    const [arrangement, setArrangement] = useState<Arrangement | null>(null);
    const [byTouch, setByTouch] = useState(false);
    // The handlers and the screen-reader announcements run between renders, so
    // they read the board from here instead of from the state above.
    const live = useRef<Arrangement | null>(null);
    const origin = useRef<{ columnId: number; index: number } | null>(null);
    const aimedAt = useRef<string | null>(null);
    const openIds = useRef(openColumnIds);
    openIds.current = openColumnIds;

    const shown = arrangement ?? { cards, columns };

    const apply = useCallback((next: Arrangement) => {
        live.current = next;
        setArrangement(next);
    }, []);

    const collisionDetection = useCallback<CollisionDetection>((args) => {
        const draggingColumn = dataOf(args.active)?.type === 'column';
        const containers = args.droppableContainers.filter(
            (container) => (dataOf(container)?.type === 'column') === draggingColumn,
        );
        const touched = pointerWithin({ ...args, droppableContainers: containers });
        if (draggingColumn) {
            // The column under the pointer wins, so a narrow collapsed one is as easy to aim at as a wide one.
            return touched.length > 0 ? touched : closestCenter({ ...args, droppableContainers: containers });
        }

        const collisions =
            touched.length > 0 ? touched : rectIntersection({ ...args, droppableContainers: containers });
        const first = getFirstCollision(collisions, 'id');
        const list = containers.find((container) => container.id === first);
        const data = dataOf(list);
        if (data?.type !== 'list') {
            return collisions;
        }

        // A column's drop area covers its cards: hand the drag to the nearest one so it lands between two cards.
        const inside = containers.filter((container) => sitsIn(container, data.columnId, args.active.id));

        return inside.length === 0 ? collisions : closestCenter({ ...args, droppableContainers: inside });
    }, []);

    const coordinateGetter = useCallback<KeyboardCoordinateGetter>((event, { currentCoordinates, context }) => {
        if (!ARROWS.includes(event.code)) {
            return;
        }
        event.preventDefault();

        const board = live.current;
        const { active, collisionRect, droppableRects } = context;
        if (!board || !active || !collisionRect) {
            return currentCoordinates;
        }

        const target = keyboardTarget(event.code, board, openIds.current, active);
        const rect = target === null ? undefined : droppableRects.get(target);
        if (!rect) {
            return currentCoordinates;
        }

        // Land the item exactly on its new neighbour and let the collision detection read the rest.
        return {
            x: currentCoordinates.x + rect.left - collisionRect.left,
            y: currentCoordinates.y + rect.top - collisionRect.top,
        };
    }, []);

    const onDragStart = useCallback(
        ({ active, activatorEvent }: DragStartEvent) => {
            const data = dataOf(active);
            if (!data) {
                return;
            }
            setByTouch(activatorEvent.type.startsWith('touch'));

            apply({ cards, columns });
            aimedAt.current = null;
            if (data.type === 'column') {
                origin.current = { columnId: data.columnId, index: columns.findIndex((c) => c.id === data.columnId) };
                setPicked({ kind: 'column', id: data.columnId });
            } else {
                const id = Number(active.id);
                origin.current = { columnId: data.columnId, index: positionOf(cards, id, data.columnId, isStored) };
                setPicked({ kind: 'card', id });
            }
        },
        [apply, cards, columns],
    );

    const onDragOver = useCallback(
        ({ active, over, activatorEvent, delta }: DragOverEvent) => {
            const board = live.current;
            const data = dataOf(active);
            if (!board || !over || !data) {
                return;
            }

            // Moving the item changes the shape of the board, which can point the drag at a new
            // target, which would move it again: only answer where the hand or the keyboard has gone.
            const aim = `${delta.x},${delta.y}`;
            if (aim === aimedAt.current) {
                return;
            }
            aimedAt.current = aim;

            if (data.type === 'column') {
                const overColumn = dataOf(over);
                const index = overColumn ? board.columns.findIndex((c) => c.id === overColumn.columnId) : -1;
                if (index !== -1) {
                    apply({ ...board, columns: placeColumn(board.columns, data.columnId, index) });
                }

                return;
            }

            const id = Number(active.id);
            const target = cardTarget(board.cards, id, over, active.rect.current.translated?.top ?? null);
            if (!target) {
                return;
            }
            const leaves = target.columnId !== board.cards.find((card) => card.id === id)?.column_id;
            apply({ ...board, cards: placeCard(board.cards, id, target.columnId, target.index) });
            // Another column means another list, so the grip is built again and the keyboard would be left behind.
            if (leaves && activatorEvent.type === 'keydown') {
                keepFocusOn(gripId(active.id));
            }
        },
        [apply],
    );

    const settle = useCallback(() => {
        // `live` and `origin` outlive the drag on purpose: the announcements read them right after this runs.
        setArrangement(null);
        setPicked(null);
    }, []);

    const onDragCancel = useCallback(
        ({ active, activatorEvent }: DragCancelEvent) => {
            settle();
            if (activatorEvent.type === 'keydown') {
                keepFocusOn(gripId(active.id));
            }
        },
        [settle],
    );

    const onDragEnd = useCallback(
        ({ active, activatorEvent }: DragEndEvent) => {
            const board = live.current;
            const start = origin.current;
            const data = dataOf(active);
            settle();
            // The moved item is rendered afresh in its new place, so the keyboard needs its grip back.
            if (activatorEvent.type === 'keydown') {
                keepFocusOn(gripId(active.id));
            }
            if (!board || !start || !data) {
                return;
            }

            if (data.type === 'column') {
                const index = board.columns.findIndex((column) => column.id === data.columnId);
                if (index !== -1 && index !== start.index) {
                    moveColumn(board.columns[index], index);
                }

                return;
            }

            const id = Number(active.id);
            const card = board.cards.find((other) => other.id === id);
            if (!card) {
                return;
            }
            const index = positionOf(board.cards, id, card.column_id, isStored);
            if (card.column_id !== start.columnId || index !== start.index) {
                moveCard(card, start.columnId, index);
            }
        },
        [settle],
    );

    // The slot already said out loud, so hovering around without changing it stays quiet.
    const spoken = useRef<string | undefined>(undefined);
    const announcements = useMemo<Announcements>(
        () => ({
            onDragStart: ({ active }) => {
                spoken.current = placed(active, live.current, 'moved');

                return lifted(active, live.current);
            },
            onDragOver: ({ active, over }) => {
                const message = over ? placed(active, live.current, 'moved') : undefined;
                if (!message || message === spoken.current) {
                    return undefined;
                }
                spoken.current = message;

                return message;
            },
            onDragEnd: ({ active }) => placed(active, live.current, 'dropped'),
            onDragCancel: ({ active }) => cancelled(active, live.current),
        }),
        [],
    );

    const screenReaderInstructions = useMemo<ScreenReaderInstructions>(
        () => ({ draggable: t('board.drag.instructions') }),
        [],
    );

    const byKeyboard = useMemo(() => ({ coordinateGetter }), [coordinateGetter]);
    const sensors = useSensors(
        useSensor(MouseSensor, BY_MOUSE),
        useSensor(TouchSensor, BY_TOUCH),
        useSensor(KeyboardSensor, byKeyboard),
    );

    return {
        cards: shown.cards,
        columns: shown.columns,
        activeCard: picked?.kind === 'card' ? (shown.cards.find((card) => card.id === picked.id) ?? null) : null,
        activeColumn: picked?.kind === 'column' ? (shown.columns.find((c) => c.id === picked.id) ?? null) : null,
        canMoveCards,
        canMoveColumns,
        // On a phone the card is usually dropped columns away from where it started. The drop
        // animation scrolls the card's old place back into view before the move lands, which
        // would throw the strip back to the first column.
        dropAnimation: byTouch ? null : undefined,
        context: {
            sensors,
            collisionDetection,
            accessibility: { announcements, screenReaderInstructions },
            // Columns grow and shrink as the card travels, so their drop areas are measured again as it moves.
            measuring: { droppable: { strategy: MeasuringStrategy.Always } },
            // A column fills a phone screen, so holding the card at the edge pages slowly enough to stop on the next one.
            autoScroll: { threshold: { x: 0.2, y: 0.2 }, acceleration: byTouch ? 3 : 10 },
            onDragStart,
            onDragOver,
            onDragEnd,
            onDragCancel,
        },
    };
}

/**
 * Hands a grip back to the keyboard after a move.
 *
 * The moved item is drawn again — in another list when it changed column, and
 * once more when the optimistic props land — and each new element starts
 * unfocused. Asking for a few frames in a row covers every redraw.
 */
function keepFocusOn(id: string, tries = 5) {
    requestAnimationFrame(() => {
        document.getElementById(id)?.focus();
        if (tries > 0) {
            keepFocusOn(id, tries - 1);
        }
    });
}

function isStored(card: Card) {
    return !isPending(card);
}

function sitsIn(container: DroppableContainer, columnId: number, activeId: UniqueIdentifier) {
    const data = dataOf(container);

    return data?.type === 'card' && data.columnId === columnId && container.id !== activeId;
}

/** The column and the slot the dragged card would take if it were dropped on `over`. */
function cardTarget(cards: Card[], cardId: number, over: Over, translatedTop: number | null) {
    const data = dataOf(over);
    if (data?.type === 'list') {
        return { columnId: data.columnId, index: cardsOf(cards, data.columnId).length };
    }

    const overCard = cards.find((card) => card.id === Number(over.id));
    if (!overCard || overCard.id === cardId) {
        return null;
    }

    const column = cardsOf(cards, overCard.column_id);
    const index = column.findIndex((card) => card.id === overCard.id);
    const moved = cards.find((card) => card.id === cardId);
    if (moved?.column_id === overCard.column_id) {
        return { columnId: overCard.column_id, index };
    }

    // Coming from another column, the card takes the slot it covers, or the next one when it is already past it.
    const below = translatedTop !== null && translatedTop > over.rect.top + over.rect.height;

    return { columnId: overCard.column_id, index: index + (below ? 1 : 0) };
}

/** The droppable an arrow key aims the lifted item at. */
function keyboardTarget(
    code: string,
    { cards, columns }: Arrangement,
    openColumnIds: number[],
    active: Active,
): UniqueIdentifier | null {
    const data = dataOf(active);
    if (!data) {
        return null;
    }

    if (data.type === 'column') {
        const index = columns.findIndex((column) => column.id === data.columnId);
        const step = code === 'ArrowLeft' ? -1 : code === 'ArrowRight' ? 1 : 0;
        const target = step === 0 ? undefined : columns[index + step];

        return target ? columnItemId(target.id) : null;
    }

    const id = Number(active.id);
    const card = cards.find((other) => other.id === id);
    if (!card) {
        return null;
    }
    const column = cardsOf(cards, card.column_id);
    const index = column.findIndex((other) => other.id === id);

    if (code === 'ArrowUp' || code === 'ArrowDown') {
        const neighbour = column[index + (code === 'ArrowUp' ? -1 : 1)];

        return neighbour ? neighbour.id : null;
    }

    const open = columns.filter((other) => openColumnIds.includes(other.id));
    const here = open.findIndex((other) => other.id === card.column_id);
    const target = open[here + (code === 'ArrowLeft' ? -1 : 1)];
    if (!target) {
        return null;
    }
    const theirs = cardsOf(cards, target.id);

    return theirs.length === 0 ? cardListItemId(target.id) : theirs[Math.min(index, theirs.length - 1)].id;
}

function moveCard(card: Card, from: number, index: number) {
    const to = card.column_id;

    router
        .optimistic<{ cards: Card[]; columns: Column[] }>((props) => ({
            cards: placeCard(props.cards, card.id, to, index, isStored),
            columns: from === to ? props.columns : props.columns.map(recount(from, to)),
        }))
        .put(
            `/cards/${card.id}/position`,
            { column_id: to, position: index },
            {
                preserveScroll: true,
                onError: (errors) => refused(errors, t('board.drag.card_failed', { card: card.title })),
                ...onFailure(t('board.drag.card_failed', { card: card.title })),
            },
        );
}

function moveColumn(column: Column, index: number) {
    router
        .optimistic<{ columns: Column[] }>((props) => ({ columns: placeColumn(props.columns, column.id, index) }))
        .put(
            `/columns/${column.id}/position`,
            { position: index },
            {
                preserveScroll: true,
                onError: (errors) => refused(errors, t('board.drag.column_failed', { column: column.name })),
                ...onFailure(t('board.drag.column_failed', { column: column.name })),
            },
        );
}

const recount = (from: number, to: number) => (column: Column) => {
    if (column.cards_count === undefined) {
        return column;
    }
    if (column.id === from) {
        return { ...column, cards_count: Math.max(0, column.cards_count - 1) };
    }

    return column.id === to ? { ...column, cards_count: column.cards_count + 1 } : column;
};

/**
 * Inertia has already put the board back; this only says why, when nothing else
 * will. A refusal the handler words itself arrives as an action error, which
 * the shared toasts announce on their own.
 */
function refused(errors: Record<string, string>, message: string) {
    if (!ACTION_ERRORS.some((key) => key in errors)) {
        toast(message);
    }
}

function lifted(active: Active, board: Arrangement | null) {
    const data = dataOf(active);
    if (data?.type === 'column') {
        return t('board.drag.lifted_column', {
            column: board?.columns.find((c) => c.id === data.columnId)?.name ?? '',
        });
    }

    return t('board.drag.lifted_card', { card: board?.cards.find((c) => c.id === Number(active.id))?.title ?? '' });
}

function placed(active: Active, board: Arrangement | null, how: 'moved' | 'dropped') {
    const data = dataOf(active);
    if (!board || !data) {
        return undefined;
    }

    if (data.type === 'column') {
        const index = board.columns.findIndex((column) => column.id === data.columnId);

        return t(how === 'moved' ? 'board.drag.column_moved' : 'board.drag.column_dropped', {
            column: board.columns[index]?.name ?? '',
            position: index + 1,
            total: board.columns.length,
        });
    }

    const card = board.cards.find((other) => other.id === Number(active.id));
    if (!card) {
        return undefined;
    }
    const column = board.columns.find((other) => other.id === card.column_id);
    const index = positionOf(board.cards, card.id, card.column_id, isStored);

    return t(how === 'moved' ? 'board.drag.card_moved' : 'board.drag.card_dropped', {
        card: card.title,
        column: column?.name ?? '',
        position: index + 1,
    });
}

function cancelled(active: Active, board: Arrangement | null) {
    const data = dataOf(active);
    const name =
        data?.type === 'column'
            ? board?.columns.find((c) => c.id === data.columnId)?.name
            : board?.cards.find((c) => c.id === Number(active.id))?.title;

    return name === undefined ? t('board.drag.cancelled_unnamed') : t('board.drag.cancelled', { item: name });
}
