import { useDroppable } from '@dnd-kit/core';
import { SortableContext } from '@dnd-kit/sortable';

import type { Card, Column, Label } from '../../types';
import { t } from '../i18n';
import CardTile from './CardTile';
import { isPending } from './CardComposer';
import { cardListItemId, type DragData, noDisplacement } from './dragItems';
import SortableCard from './SortableCard';

interface CardListProps {
    column: Column;
    cards: Card[];
    labels: Label[];
    query: string;
    /** Whether this member can move cards into and inside this column. */
    movable: boolean;
}

export default function CardList({ column, cards, labels, query, movable }: CardListProps) {
    const { setNodeRef } = useDroppable({
        id: cardListItemId(column.id),
        data: { type: 'list', columnId: column.id } satisfies DragData,
        disabled: !movable,
    });

    if (cards.length === 0 && !movable) {
        return null;
    }

    return (
        <ol
            ref={setNodeRef}
            // A box that scrolls on one axis can be scrolled on both, and the auto-scroll of a
            // drag heading for the next column pushes this one sideways: keep it where it is.
            onScroll={(event) => {
                if (event.currentTarget.scrollLeft !== 0) {
                    event.currentTarget.scrollLeft = 0;
                }
            }}
            className="mt-2 flex min-h-10 flex-col gap-1.5 overflow-x-hidden overflow-y-auto rounded-md p-0.5"
            aria-label={t('board.column.cards')}
        >
            <SortableContext
                items={cards.filter((card) => !isPending(card)).map((card) => card.id)}
                strategy={noDisplacement}
            >
                {cards.map((card) =>
                    isPending(card) ? (
                        <li key={card.id}>
                            <CardTile card={card} labels={labels} query={query} />
                        </li>
                    ) : (
                        <SortableCard
                            key={card.id}
                            card={card}
                            columnId={column.id}
                            labels={labels}
                            query={query}
                            enabled={movable}
                        />
                    ),
                )}
            </SortableContext>
        </ol>
    );
}
