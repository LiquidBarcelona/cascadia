import type { ButtonHTMLAttributes, KeyboardEvent, ReactNode } from 'react';

import Popover, { type PopoverAlign, type PopoverTrigger } from './Popover';

// The ring is drawn inside: the panel scrolls, and an outside one would be clipped.
export const menuItemClasses =
    'flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left text-sm text-text transition-colors max-sm:min-h-11 ' +
    'hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:-outline-offset-2';

interface Props {
    /** Names the list of actions for screen readers. */
    label: string;
    trigger: (trigger: PopoverTrigger) => ReactNode;
    children: (api: { close: () => void }) => ReactNode;
    align?: PopoverAlign;
    width?: string;
    /** A bottom sheet on a phone; see `Popover`. */
    sheet?: boolean;
}

/**
 * A button and a list of actions. The panel is a native popover, so Escape and
 * a click outside close it; the arrow keys walk its buttons and links.
 */
export default function Menu({ label, trigger, children, align = 'end', width = 'w-56', sheet = false }: Props) {
    return (
        <Popover
            label={label}
            trigger={trigger}
            align={align}
            width={width}
            sheet={sheet}
            className="py-1"
            onOpen={(panel) => itemsOf(panel)[0]?.focus()}
            onKeyDown={move}
        >
            {children}
        </Popover>
    );
}

export function MenuItem({ children, ...button }: ButtonHTMLAttributes<HTMLButtonElement>) {
    return (
        <button type="button" {...button} className={menuItemClasses}>
            {children}
        </button>
    );
}

export function MenuSeparator() {
    return <hr className="my-1 border-border" />;
}

function itemsOf(panel: HTMLElement): HTMLElement[] {
    return [...panel.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]')];
}

function move(event: KeyboardEvent<HTMLDivElement>) {
    const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End'];
    if (!keys.includes(event.key)) {
        return;
    }

    const items = itemsOf(event.currentTarget);
    if (items.length === 0) {
        return;
    }

    event.preventDefault();
    const current = items.indexOf(document.activeElement as HTMLElement);
    const next =
        event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? items.length - 1
              : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;

    items[next].focus();
}
