import { Maximize2, Plus } from 'lucide-react';
import { useCallback, useState } from 'react';

import type { Card, Column, Label } from '../../types';
import Button from '../ui/Button';
import CardComposer, { type ComposerPlacement } from './CardComposer';
import CardList from './CardList';
import ColumnHeader, { CardCount } from './ColumnHeader';
import type { CardDrag } from './useCardDrag';

interface BoardColumnProps {
    column: Column;
    index: number;
    isLast: boolean;
    cards: Card[];
    labels: Label[];
    query: string;
    filtering: boolean;
    drag: CardDrag | null;
    collapsed: boolean;
    onToggleCollapsed: () => void;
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
    filtering,
    drag,
    collapsed,
    onToggleCollapsed,
    canConfigure,
    canManageCards,
}: BoardColumnProps) {
    const [composer, setComposer] = useState<ComposerPlacement | null>(null);
    const closeComposer = useCallback(() => setComposer(null), []);
    // While filtering the cards prop holds only the matches; the column's own count holds them all.
    const total = column.cards_count ?? cards.length;

    if (collapsed) {
        return (
            <li className="relative flex max-h-full shrink-0 snap-start">
                <h2 className="flex">
                    <button
                        type="button"
                        onClick={onToggleCollapsed}
                        aria-label={`Expandir la columna ${column.name}`}
                        title="Expandir columna"
                        className="flex w-10 cursor-pointer flex-col items-center gap-2 rounded-lg border border-border
                            bg-surface-sunken py-2 text-text transition-colors hover:bg-surface-hover"
                    >
                        <Maximize2 aria-hidden="true" className="size-3.5 shrink-0 text-text-subtle" />
                        <CardCount visible={cards.length} total={total} filtering={filtering} />
                        <span className="min-h-0 truncate text-sm font-semibold [writing-mode:vertical-rl]">
                            {column.name}
                        </span>
                    </button>
                </h2>
            </li>
        );
    }

    return (
        <li
            // `relative` holds the sr-only labels inside the scroller: loose, they widen the page.
            className="relative flex max-h-full w-72 shrink-0 snap-start flex-col rounded-lg border border-border
                bg-surface-sunken p-2"
        >
            <ColumnHeader
                column={column}
                index={index}
                isLast={isLast}
                visible={cards.length}
                total={total}
                filtering={filtering}
                canConfigure={canConfigure}
                canManageCards={canManageCards}
                onAddCard={() => setComposer('top')}
                onCollapse={onToggleCollapsed}
            />
            {composer === 'top' && <CardComposer column={column} placement="top" onClose={closeComposer} />}
            <CardList column={column} cards={cards} labels={labels} query={query} drag={drag} />
            {composer === 'bottom' && <CardComposer column={column} placement="bottom" onClose={closeComposer} />}
            {canManageCards && composer !== 'bottom' && (
                <Button variant="ghost" size="sm" onClick={() => setComposer('bottom')} className="mt-1.5 self-start">
                    <Plus aria-hidden="true" className="size-3.5" />
                    Añadir tarjeta
                </Button>
            )}
        </li>
    );
}
