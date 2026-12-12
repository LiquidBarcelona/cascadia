import { useRef } from 'react';

import type { Card } from '../../types';

/**
 * Hands back the card objects the board already had, for every card the server
 * sends again unchanged.
 *
 * A move landing, a filter, someone else's edit arriving over Reverb: each one
 * brings a fresh set of cards parsed out of JSON, and React cannot tell them
 * from the ones already on screen — every tile would be drawn again. Reading
 * five hundred cards is far cheaper than drawing them, so a card that did not
 * change keeps the very object it had, and the memo on its tile holds.
 */
export default function useSteadyCards(cards: Card[]): Card[] {
    const seen = useRef<{ from: Card[]; cards: Card[]; byId: Map<number, Card> }>({
        from: [],
        cards: [],
        byId: new Map(),
    });
    if (cards === seen.current.from) {
        return seen.current.cards;
    }

    const steady = cards.map((card) => {
        const before = seen.current.byId.get(card.id);

        return before && same(before, card) ? before : card;
    });
    seen.current = { from: cards, cards: steady, byId: new Map(steady.map((card) => [card.id, card])) };

    return steady;
}

/** Deep equality over what the server sends: objects, arrays and scalars, nothing else. */
function same(a: unknown, b: unknown): boolean {
    if (a === b) {
        return true;
    }
    if (Array.isArray(a) || Array.isArray(b)) {
        return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, i) => same(item, b[i]));
    }
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
        return false;
    }

    const keys = Object.keys(a);

    return (
        keys.length === Object.keys(b).length &&
        keys.every((key) => same((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]))
    );
}
