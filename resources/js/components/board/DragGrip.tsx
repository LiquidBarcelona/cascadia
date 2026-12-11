import { GripVertical } from 'lucide-react';
import type { KeyboardEvent } from 'react';

import type { DragHandle } from './dragItems';

export const gripClasses =
    'shrink-0 cursor-grab rounded-xs text-text-subtle transition-colors hover:text-text ' +
    'focus-visible:outline-2 focus-visible:outline-accent active:cursor-grabbing';

/**
 * The grip of a card or a column. The pointer can grab the whole tile or
 * header, so this is really the handle for the keyboard and screen readers:
 * it is what carries @dnd-kit's own description of the item.
 */
export default function DragGrip({
    id,
    handle,
    label,
    className = '',
}: {
    id: string;
    handle: DragHandle;
    label: string;
    className?: string;
}) {
    return (
        <button
            type="button"
            id={id}
            ref={handle.setRef}
            {...handle.attributes}
            onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => handle.listeners?.onKeyDown?.(event)}
            aria-label={label}
            className={`${gripClasses} ${className}`}
        >
            <GripVertical aria-hidden="true" className="size-3.5" />
        </button>
    );
}

/** The same grip, in a preview that nothing can be dragged from. */
export function StaticGrip({ className = '' }: { className?: string }) {
    return <GripVertical aria-hidden="true" className={`size-3.5 ${gripClasses} ${className}`} />;
}
