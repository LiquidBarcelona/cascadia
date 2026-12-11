import { useLayoutEffect, useRef, type RefObject } from 'react';

const DURATION = 180;
const EASING = 'cubic-bezier(0.2, 0, 0.2, 1)';

interface Spot {
    parent: Element | null;
    left: number;
    top: number;
}

/**
 * Slides an element from where it was to where it has just moved to.
 *
 * Reordering a list moves its items in one frame, with nothing to animate. This
 * remembers each layout position and, while `enabled`, plays the jump backwards:
 * the element starts at its old place and travels to the new one. Offsets are
 * read from the layout, not from the screen, so scrolling the board mid-drag
 * never looks like a move.
 */
export default function useFlip(ref: RefObject<HTMLElement | null>, enabled: boolean) {
    const previous = useRef<Spot | null>(null);

    useLayoutEffect(() => {
        const node = ref.current;
        if (!node) {
            previous.current = null;

            return;
        }

        const spot: Spot = { parent: node.offsetParent, left: node.offsetLeft, top: node.offsetTop };
        const was = previous.current;
        previous.current = spot;
        if (!enabled || !was || was.parent !== spot.parent) {
            return;
        }

        const x = was.left - spot.left;
        const y = was.top - spot.top;
        if ((x === 0 && y === 0) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            return;
        }

        node.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], {
            duration: DURATION,
            easing: EASING,
        });
    });
}
