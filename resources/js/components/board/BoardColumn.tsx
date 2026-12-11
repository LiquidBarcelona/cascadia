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
            className="relative flex w-72 shrink-0 snap-start flex-col rounded-lg border border-zinc-200 bg-zinc-100 p-3"
        >
            {canConfigure ? (
                <ColumnSettings column={column} index={index} isLast={isLast} />
            ) : (
                <h2 className="font-semibold">{column.name}</h2>
            )}
            <CardList column={column} cards={cards} labels={labels} query={query} drag={drag} />
            {canManageCards && <NewCardForm column={column} />}
        </li>
    );
}
