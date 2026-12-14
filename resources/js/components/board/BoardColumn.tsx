import { useSortable } from '@dnd-kit/sortable';
import { Maximize2, Plus } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';

import type { Card, Column, Label } from '../../types';
import { t } from '../i18n';
import Button from '../ui/Button';
import CardComposer, { type ComposerPlacement, useComposerRequests } from './CardComposer';
import CardList from './CardList';
import ColumnHeader, { CardCount } from './ColumnHeader';
import { columnItemId, type DragData } from './dragItems';
import useFlip from './useFlip';

/** Below `sm` a column takes almost the whole screen, leaving the edge of the next one in sight. */
export const columnWidth = 'w-[calc(100vw-3rem)] sm:w-72';

interface BoardColumnProps {
    column: Column;
    index: number;
    isLast: boolean;
    cards: Card[];
    labels: Label[];
    query: string;
    filtering: boolean;
    /** Whether cards can be dragged into and inside this column. */
    movableCards: boolean;
    /** Whether this member can reorder the columns themselves. */
    movableColumn: boolean;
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
    movableCards,
    movableColumn,
    collapsed,
    onToggleCollapsed,
    canConfigure,
    canManageCards,
}: BoardColumnProps) {
    const [composer, setComposer] = useState<ComposerPlacement | null>(null);
    const closeComposer = useCallback(() => setComposer(null), []);
    useComposerRequests(
        column.id,
        useCallback(() => setComposer('bottom'), []),
    );
    // While filtering the cards prop holds only the matches; the column's own count holds them all.
    const total = column.cards_count ?? cards.length;
    // A collapsed column still takes other columns, but has no header to be dragged by.
    const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging, isSorting } = useSortable({
        id: columnItemId(column.id),
        data: { type: 'column', columnId: column.id } satisfies DragData,
        disabled: { draggable: !movableColumn || collapsed, droppable: false },
        attributes: { roleDescription: t('board.column.role') },
    });
    const item = useRef<HTMLLIElement | null>(null);
    useFlip(item, isSorting && !isDragging);
    const setItem = (node: HTMLLIElement | null) => {
        item.current = node;
        setNodeRef(node);
    };
    const ghost = isDragging ? 'opacity-40' : '';

    if (collapsed) {
        return (
            <li ref={setItem} className={`relative flex max-h-full shrink-0 snap-start ${ghost}`}>
                <h2 className="flex">
                    <button
                        type="button"
                        onClick={onToggleCollapsed}
                        title={t('board.column.expand')}
                        className="flex w-10 cursor-pointer flex-col items-center gap-2 rounded-lg border border-border
                            bg-surface-sunken py-2 text-text transition-colors hover:bg-surface-hover"
                    >
                        <Maximize2 aria-hidden="true" className="size-3.5 shrink-0 text-text-subtle" />
                        {/* Named by its own text, not an `aria-label`: the name and the count are written on it. */}
                        <span className="sr-only">{t('board.column.expand_name')}</span>
                        <span className="min-h-0 truncate text-sm font-semibold [writing-mode:vertical-rl]">
                            {column.name}
                        </span>
                        <CardCount visible={cards.length} total={total} filtering={filtering} />
                    </button>
                </h2>
            </li>
        );
    }

    return (
        <li
            ref={setItem}
            data-column-id={column.id}
            // `relative` holds the sr-only labels inside the scroller: loose, they widen the page.
            className={`relative flex max-h-full shrink-0 snap-start flex-col rounded-lg border border-border
                bg-surface-sunken p-2 ${columnWidth} ${ghost}`}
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
                drag={movableColumn ? { setRef: setActivatorNodeRef, attributes, listeners } : null}
            />
            {composer === 'top' && <CardComposer column={column} placement="top" onClose={closeComposer} />}
            <CardList column={column} cards={cards} labels={labels} query={query} movable={movableCards} />
            {composer === 'bottom' && <CardComposer column={column} placement="bottom" onClose={closeComposer} />}
            {canManageCards && composer !== 'bottom' && (
                <Button variant="ghost" size="sm" onClick={() => setComposer('bottom')} className="mt-1.5 self-start">
                    <Plus aria-hidden="true" className="size-3.5" />
                    {t('board.column.add_card')}
                </Button>
            )}
        </li>
    );
}
