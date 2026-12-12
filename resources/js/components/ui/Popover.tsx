import { type ReactNode, type RefObject, useCallback, useEffect, useRef, useState } from 'react';

import { usePausedLiveUpdates } from '../liveUpdates';

export type PopoverAlign = 'start' | 'end';

export interface PopoverTrigger {
    ref: RefObject<HTMLButtonElement | null>;
    open: boolean;
    toggle: () => void;
}

interface Props {
    /** Names the panel for screen readers. */
    label: string;
    trigger: (trigger: PopoverTrigger) => ReactNode;
    children: (api: { close: () => void }) => ReactNode;
    align?: PopoverAlign;
    /** Tailwind width class for the panel. */
    width?: string;
    className?: string;
    onKeyDown?: (event: React.KeyboardEvent<HTMLDivElement>) => void;
    onOpen?: (panel: HTMLDivElement) => void;
    /** On a phone the panel rises from the bottom edge as a sheet instead of hanging from its button. */
    sheet?: boolean;
}

const MARGIN = 8;
const PHONE = '(max-width: 639.98px)';

// The sheet look only applies below `sm`, so the same panel still drops down from its button on a wider screen.
const sheetClasses =
    'max-sm:inset-x-0 max-sm:top-auto max-sm:bottom-0 max-sm:w-full max-sm:max-w-full max-sm:max-h-[80dvh] ' +
    'max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 max-sm:pb-[env(safe-area-inset-bottom)] ' +
    'max-sm:backdrop:bg-surface-backdrop';

/**
 * A panel anchored under a button, on the native popover API: the browser gives
 * us the top layer, Escape and the click-outside dismissal for free. Only the
 * placement is ours, because CSS anchor positioning is not everywhere yet.
 */
export default function Popover({
    label,
    trigger,
    children,
    align = 'start',
    width = 'w-64',
    className = '',
    onKeyDown,
    onOpen,
    sheet = false,
}: Props) {
    const button = useRef<HTMLButtonElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    // A live reload while a picker is open would redraw the board under it and take it away.
    usePausedLiveUpdates(open);

    const place = useCallback(() => {
        const anchor = button.current?.getBoundingClientRect();
        const element = panel.current;
        if (!anchor || !element) {
            return;
        }
        if (sheet && window.matchMedia(PHONE).matches) {
            element.style.left = element.style.top = element.style.maxHeight = '';
            return;
        }

        const panelWidth = element.offsetWidth;
        const left = align === 'end' ? anchor.right - panelWidth : anchor.left;
        const room = window.innerWidth - panelWidth - MARGIN;

        element.style.left = `${Math.round(Math.min(Math.max(MARGIN, left), Math.max(MARGIN, room)))}px`;
        element.style.top = `${Math.round(anchor.bottom + 4)}px`;
        element.style.maxHeight = `${Math.round(Math.max(120, window.innerHeight - anchor.bottom - MARGIN * 2))}px`;
    }, [align, sheet]);

    const close = useCallback(() => panel.current?.hidePopover(), []);

    const toggle = useCallback(() => {
        if (panel.current?.matches(':popover-open')) {
            close();
            return;
        }
        panel.current?.showPopover();
        place();
    }, [close, place]);

    useEffect(() => {
        if (!open) {
            return;
        }
        window.addEventListener('resize', place);
        // `true`: the board scrolls its columns, not the window.
        window.addEventListener('scroll', place, true);

        return () => {
            window.removeEventListener('resize', place);
            window.removeEventListener('scroll', place, true);
        };
    }, [open, place]);

    return (
        <>
            {trigger({ ref: button, open, toggle })}
            <div
                ref={panel}
                popover="auto"
                aria-label={label}
                onToggle={(event) => {
                    const opened = event.newState === 'open';
                    setOpen(opened);
                    if (opened) {
                        onOpen?.(event.currentTarget);
                    } else if (document.activeElement === document.body) {
                        // The focus was in the panel and went with it: give it back to the trigger,
                        // or the next Tab starts over from the top of the page.
                        button.current?.focus({ preventScroll: true });
                    }
                }}
                onKeyDown={onKeyDown}
                className={`fixed m-0 overflow-y-auto rounded-lg border border-border bg-surface-overlay p-0
                    text-text shadow-lg ${width} ${sheet ? sheetClasses : ''} ${className}`}
            >
                {children({ close })}
            </div>
        </>
    );
}
