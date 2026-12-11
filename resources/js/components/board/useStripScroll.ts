import { useEffect, useRef } from 'react';

/**
 * Horizontal scrolling for the column strip with a mouse: drag the empty
 * background, or turn the wheel with Shift held. Touch and trackpads already
 * scroll it natively, and cards keep their own drag and drop because only a
 * press on the strip itself (the gaps around the columns) starts a pan.
 */
export default function useStripScroll<T extends HTMLElement>() {
    const ref = useRef<T>(null);

    useEffect(() => {
        const strip = ref.current;
        if (!strip) {
            return;
        }

        let pan: { x: number; left: number; pointer: number } | null = null;

        const down = (event: PointerEvent) => {
            if (event.pointerType !== 'mouse' || event.button !== 0 || event.target !== strip) {
                return;
            }
            pan = { x: event.clientX, left: strip.scrollLeft, pointer: event.pointerId };
            strip.setPointerCapture(event.pointerId);
            strip.style.cursor = 'grabbing';
            event.preventDefault();
        };
        const move = (event: PointerEvent) => {
            if (pan && event.pointerId === pan.pointer) {
                strip.scrollLeft = pan.left - (event.clientX - pan.x);
            }
        };
        const up = (event: PointerEvent) => {
            if (pan && event.pointerId === pan.pointer) {
                strip.releasePointerCapture(event.pointerId);
                strip.style.cursor = '';
                pan = null;
            }
        };
        // Browsers only turn Shift+wheel sideways on some systems: do it everywhere.
        const wheel = (event: WheelEvent) => {
            if (event.shiftKey && event.deltaX === 0 && event.deltaY !== 0) {
                strip.scrollLeft += event.deltaY;
                event.preventDefault();
            }
        };

        strip.addEventListener('pointerdown', down);
        strip.addEventListener('pointermove', move);
        strip.addEventListener('pointerup', up);
        strip.addEventListener('pointercancel', up);
        strip.addEventListener('wheel', wheel, { passive: false });

        return () => {
            strip.removeEventListener('pointerdown', down);
            strip.removeEventListener('pointermove', move);
            strip.removeEventListener('pointerup', up);
            strip.removeEventListener('pointercancel', up);
            strip.removeEventListener('wheel', wheel);
        };
    }, []);

    return ref;
}
