import type { Card, Column, Label } from '../../types';
import CardList from './CardList';
import ColumnSettings from './ColumnSettings';
import NewCardForm from './NewCardForm';
import type { CardDrag } from './useCardDrag';

interface BoardColumnProps {
    column: Column;
    index: number;
    isLast: boolean;
    cards: Card[];
    labels: Label[];
    query: string;
    drag: CardDrag | null;
    canConfigure: boolean;
    canManageCards: boolean;
}

export default function BoardColumn({
    column,
    index,
    isLast,
    cards,
    labels,
    query,
    drag,
    canConfigure,
    canManageCards,
}: BoardColumnProps) {
    return (
        <li
            // `relative` holds the sr-only labels inside the scroller: loose, they widen the page.
            className="relative flex max-h-full w-72 shrink-0 snap-start flex-col rounded-lg border border-border
                bg-surface-sunken p-2"
        >
            {canConfigure ? (
                <ColumnSettings column={column} index={index} isLast={isLast} count={cards.length} />
            ) : (
                <div className="flex items-center gap-1.5 px-1 py-0.5">
                    <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{column.name}</h2>
                    <span className="text-xs tabular-nums text-text-subtle">{cards.length}</span>
                </div>
            )}
            <CardList column={column} cards={cards} labels={labels} query={query} drag={drag} />
            {canManageCards && <NewCardForm column={column} />}
        </li>
    );
}
