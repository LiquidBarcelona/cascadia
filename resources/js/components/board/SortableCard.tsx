import { useSortable } from '@dnd-kit/sortable';
import { useRef } from 'react';

import type { Card, Label } from '../../types';
import CardTile from './CardTile';
import DragGrip from './DragGrip';
import { type DragData, gripId } from './dragItems';
import useFlip from './useFlip';

interface Props {
    card: Card;
    columnId: number;
    labels: Label[];
    query: string;
    enabled: boolean;
}

/**
 * A card that can be picked up with the mouse, a long press or the keyboard.
 *
 * The pointer takes the whole tile, so a card is grabbed wherever it is held;
 * the grip is the handle screen readers and the keyboard use. While the card
 * travels, what stays behind is this same element, emptied: the gap it leaves
 * is the placeholder, and it is always the right height.
 */
export default function SortableCard({ card, columnId, labels, query, enabled }: Props) {
    const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging, isSorting } = useSortable({
        id: card.id,
        data: { type: 'card', columnId } satisfies DragData,
        disabled: !enabled,
        attributes: { roleDescription: 'tarjeta movible' },
    });
    const item = useRef<HTMLLIElement | null>(null);
    useFlip(item, isSorting && !isDragging);
    const { onKeyDown: _ignored, ...pointer } = listeners ?? {};

    return (
        <li
            ref={(node) => {
                item.current = node;
                setNodeRef(node);
            }}
            {...(enabled ? pointer : {})}
            // A long press picks the card up, so the phone must not select its text or open its link menu.
            className={`relative rounded-md ${enabled ? 'select-none [-webkit-touch-callout:none]' : ''} ${
                isDragging ? 'bg-accent-soft outline-2 outline-dashed -outline-offset-2 outline-accent-border' : ''
            }`}
        >
            {/* `opacity-0`, never `invisible`: a hidden subtree loses the focus a keyboard drag lives on. */}
            <div className={isDragging ? 'opacity-0' : ''}>
                <CardTile
                    card={card}
                    labels={labels}
                    query={query}
                    handle={
                        enabled ? (
                            <DragGrip
                                id={gripId(card.id)}
                                handle={{ setRef: setActivatorNodeRef, attributes, listeners }}
                                label={`Mover la tarjeta ${card.title}`}
                                className="mt-0.5"
                            />
                        ) : null
                    }
                />
            </div>
        </li>
    );
}
