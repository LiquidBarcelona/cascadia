import type { ReactNode } from 'react';

import type { PopoverTrigger } from '../ui/Popover';

/**
 * The current value of a card property, as the button that opens its picker:
 * one click to open, one to choose.
 */
export default function PropertyTrigger({
    trigger: { ref, open, toggle },
    action,
    children,
}: {
    trigger: PopoverTrigger;
    /** What the button does, said before the value: «Cambiar responsables». */
    action: string;
    children: ReactNode;
}) {
    return (
        <button
            ref={ref}
            type="button"
            onClick={toggle}
            aria-expanded={open}
            aria-haspopup="dialog"
            className="-mx-1.5 mt-1 flex w-[calc(100%+0.75rem)] cursor-pointer items-start rounded-md px-1.5 py-1
                text-left text-sm text-text transition-colors hover:bg-surface-hover max-sm:mt-0 max-sm:min-h-11
                max-sm:items-center"
        >
            <span className="sr-only">{action}: </span>
            {children}
        </button>
    );
}
