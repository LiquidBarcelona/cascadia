import { useLayoutEffect, useRef, useState } from 'react';

import type { Card } from '../../types';
import { isPending } from './CardComposer';

const ENTER = 200;
const LEAVE = 200;
const GLIDE = 240;
/** How long a card takes to fade out, so the overlay can match it. */
export const GHOST_DURATION = LEAVE;
const EASING = 'cubic-bezier(0.2, 0, 0.2, 1)';

/**
 * A change this big is a filter or a first load, not someone moving a card:
 * animating it would be a storm, so the board just redraws.
 */
const BULK = 8;

/** A card on its way out, drawn over the board at the place it has just left. */
export interface Ghost {
    card: Card;
    left: number;
    top: number;
    width: number;
}

interface Slot {
    columnId: number;
    index: number;
}

/**
 * Animates the board's own changes, wherever they come from.
 *
 * Nothing here decides what moved: it compares the cards it is given with the
 * ones it was given last, so a card that arrives over Reverb and a card this
 * member just archived read the same. A card that changed place slides from
 * where it was, a new one fades in, and one that is gone keeps fading for a
 * moment over the gap it left while the others close it.
 */
export default function useCardMotion(cards: Card[], enabled: boolean): Ghost[] {
    const slots = useRef<Map<number, Slot> | null>(null);
    const rects = useRef(new Map<number, DOMRect>());
    const was = useRef<Card[]>([]);
    const [ghosts, setGhosts] = useState<Ghost[]>([]);

    useLayoutEffect(() => {
        const stored = cards.filter((card) => !isPending(card));
        const previous = rects.current;
        const now = slotsOf(stored);
        const before = slots.current;
        const gone = was.current.filter((card) => !isPending(card) && !now.has(card.id));
        const fresh = before === null ? [] : stored.filter((card) => !before.has(card.id));
        const bulk = gone.length + fresh.length > BULK;
        const animate = enabled && !bulk && before !== null && !stillness();

        // A drag redraws the board every time the card under the pointer changes, and measuring
        // every tile forces a layout each time. Nothing here animates during a drag anyway, so
        // the board is only read when there is something to animate from it.
        if (!enabled) {
            slots.current = now;
            rects.current = new Map();
            was.current = cards;

            return;
        }

        const tiles = tilesOnBoard();
        const measured = new Map<number, DOMRect>();
        for (const card of stored) {
            const node = tiles.get(card.id);
            if (!node) {
                continue;
            }
            const rect = node.getBoundingClientRect();
            measured.set(card.id, rect);
            if (!animate) {
                continue;
            }
            if (fresh.some((other) => other.id === card.id)) {
                node.animate(
                    [
                        { opacity: 0, transform: 'scale(0.96)' },
                        { opacity: 1, transform: 'none' },
                    ],
                    {
                        duration: ENTER,
                        easing: EASING,
                    },
                );
                continue;
            }
            glide(node, previous.get(card.id), rect, before.get(card.id), now.get(card.id));
        }

        slots.current = now;
        rects.current = measured;
        was.current = cards;

        if (!animate || gone.length === 0) {
            return;
        }
        const leaving = gone.flatMap((card) => {
            const rect = previous.get(card.id);

            return rect ? [{ card, left: rect.left, top: rect.top, width: rect.width }] : [];
        });
        if (leaving.length === 0) {
            return;
        }
        setGhosts((shown) => [...shown, ...leaving]);
        setTimeout(() => setGhosts((shown) => shown.filter((ghost) => !leaving.includes(ghost))), LEAVE);
    });

    return ghosts;
}

function glide(node: HTMLElement, before: DOMRect | undefined, now: DOMRect, from?: Slot, to?: Slot) {
    // Only a card that changed place moves: the board scrolls without telling React, and a
    // stale rect would otherwise send a card that never moved across the screen.
    if (!before || !from || !to || (from.columnId === to.columnId && from.index === to.index)) {
        return;
    }
    const x = Math.round(before.left - now.left);
    const y = Math.round(before.top - now.top);
    if (x === 0 && y === 0) {
        return;
    }

    node.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], {
        duration: GLIDE,
        easing: EASING,
    });
}

function slotsOf(cards: Card[]): Map<number, Slot> {
    const counts = new Map<number, number>();
    const slots = new Map<number, Slot>();
    for (const card of cards) {
        const index = counts.get(card.column_id) ?? 0;
        counts.set(card.column_id, index + 1);
        slots.set(card.id, { columnId: card.column_id, index });
    }

    return slots;
}

/** Every tile on the board by card, in one sweep; a drag preview holds a copy, and the board's own comes first. */
function tilesOnBoard(): Map<number, HTMLElement> {
    const tiles = new Map<number, HTMLElement>();
    for (const node of document.querySelectorAll<HTMLElement>('[data-card-id]')) {
        const id = Number(node.dataset.cardId);
        if (!tiles.has(id)) {
            tiles.set(id, node);
        }
    }

    return tiles;
}

function stillness() {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
