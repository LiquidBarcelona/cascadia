import type { DraggableAttributes, DraggableSyntheticListeners, UniqueIdentifier } from '@dnd-kit/core';

import type { Card, Column } from '../../types';

/**
 * What a draggable or droppable stands for. A card and a column can both be
 * picked up; a `list` is the drop area a column opens for cards, so an empty
 * column can still take one.
 */
export type DragKind = 'card' | 'column' | 'list';

export interface DragData {
    type: DragKind;
    columnId: number;
}

/** Cards keep their own numeric id, so these two have to be strings. */
export const columnItemId = (columnId: number) => `column-${columnId}`;
/** A grip keeps the same element id through a move, so the keyboard can be given it back. */
export const gripId = (item: UniqueIdentifier) => `grip-${item}`;
export const cardListItemId = (columnId: number) => `list-${columnId}`;

export function dataOf(item: { data: { current?: unknown } } | null | undefined): DragData | null {
    const data = item?.data.current as DragData | undefined;

    return data?.type ? data : null;
}

export function cardsOf(cards: Card[], columnId: number): Card[] {
    return cards.filter((card) => card.column_id === columnId);
}

/**
 * Moves `cardId` to `index` among the cards of `columnId`, counting the other
 * cards only — the same index the move endpoint takes.
 *
 * `countable` says which of those cards the index counts, so an index meant for
 * the server, which knows nothing of the cards a composer has not saved yet,
 * lands on the same slot here. It defaults to all of them, the way the board
 * counts its own slots while a card is travelling.
 */
export function placeCard(
    cards: Card[],
    cardId: number,
    columnId: number,
    index: number,
    countable: (card: Card) => boolean = () => true,
): Card[] {
    const card = cards.find((other) => other.id === cardId);
    if (!card) {
        return cards;
    }

    const others = cards.filter((other) => other.id !== cardId);
    const column = cardsOf(others, columnId).filter(countable);
    const at = Math.max(0, Math.min(index, column.length));
    const next = column[at];
    const previous = column[at - 1];
    // The flat list keeps every column's cards, so the new slot is found through its neighbours.
    const insertion = next ? others.indexOf(next) : previous ? others.indexOf(previous) + 1 : others.length;

    return [...others.slice(0, insertion), { ...card, column_id: columnId }, ...others.slice(insertion)];
}

export function placeColumn(columns: Column[], columnId: number, index: number): Column[] {
    const from = columns.findIndex((column) => column.id === columnId);
    if (from === -1) {
        return columns;
    }

    const others = [...columns.slice(0, from), ...columns.slice(from + 1)];
    const at = Math.max(0, Math.min(index, others.length));

    return [...others.slice(0, at), columns[from], ...others.slice(at)];
}

/** Where a card sits now, as the position the server understands. */
export function positionOf(cards: Card[], cardId: number, columnId: number, countable: (card: Card) => boolean) {
    return cardsOf(cards, columnId)
        .filter((card) => card.id === cardId || countable(card))
        .findIndex((card) => card.id === cardId);
}

/** What a header needs to become the grip of its column. */
export interface DragHandle {
    setRef: (node: HTMLElement | null) => void;
    attributes: DraggableAttributes;
    listeners: DraggableSyntheticListeners;
}

/** The board keeps its own order while dragging, so @dnd-kit must not displace anything itself. */
export const noDisplacement = () => null;
