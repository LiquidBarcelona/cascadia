import { router } from '@inertiajs/react';
import { useState } from 'react';

import type { Card } from '../../types';

export interface DropTarget {
    columnId: number;
    position: number;
}

export interface CardDrag {
    dragged: Card | null;
    target: DropTarget | null;
    start: (card: Card) => void;
    over: (target: DropTarget) => void;
    drop: () => void;
    end: () => void;
}

export default function useCardDrag(cards: Card[]): CardDrag {
    const [dragged, setDragged] = useState<Card | null>(null);
    const [target, setTarget] = useState<DropTarget | null>(null);

    const end = () => {
        setDragged(null);
        setTarget(null);
    };

    const drop = () => {
        if (dragged && target && !isCurrentPlace(cards, dragged, target)) {
            router
                .optimistic<{ cards: Card[] }>((props) => ({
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
