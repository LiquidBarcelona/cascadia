import { DndContext, DragOverlay } from '@dnd-kit/core';
import { SortableContext } from '@dnd-kit/sortable';
import { echoIsConfigured } from '@laravel/echo-react';
import { useState } from 'react';

import ArchivedDialog from '../../components/board/ArchivedDialog';
import BackgroundDialog from '../../components/board/BackgroundDialog';
import { backgroundOf } from '../../components/board/backgrounds';
import BoardColumn, { columnWidth } from '../../components/board/BoardColumn';
import { ActiveFilters, BoardSearch, FilterMenu, filterQuery, isFiltering } from '../../components/board/BoardFilters';
import BoardHeader from '../../components/board/BoardHeader';
import BoardKeyboard from '../../components/board/BoardKeyboard';
import BoardPresence, { BoardViewers } from '../../components/board/BoardPresence';
import BoardUpdates from '../../components/board/BoardUpdates';
import CardGhosts from '../../components/board/CardGhosts';
import ColumnTabs from '../../components/board/ColumnTabs';
import { CardPreview, ColumnPreview } from '../../components/board/DragPreview';
import { cardsOf, columnItemId, noDisplacement } from '../../components/board/dragItems';
import NewColumnForm from '../../components/board/NewColumnForm';
import ShortcutsDialog from '../../components/board/ShortcutsDialog';
import useBoardDrag from '../../components/board/useBoardDrag';
import useCardMotion from '../../components/board/useCardMotion';
import useCollapsedColumns from '../../components/board/useCollapsedColumns';
import useSteadyCards from '../../components/board/useSteadyCards';
import useStripScroll from '../../components/board/useStripScroll';
import CardPanel from '../../components/card/CardPanel';
import AppLayout from '../../layouts/AppLayout';
import type {
    Activity,
    Board,
    BoardBackground,
    Card,
    CardFilters,
    Column,
    Comment,
    Label,
    User,
    Workspace,
} from '../../types';

interface Props {
    board: Board;
    workspace: Workspace;
    can_configure: boolean;
    can_archive: boolean;
    can_manage_cards: boolean;
    can_delete_cards: boolean;
    columns: Column[];
    archived_columns: Column[];
    cards: Card[];
    archived_cards: Card[];
    card: Card | null;
    following_board: boolean;
    following_card: boolean;
    favourite: boolean;
    members: User[];
    activities: Activity[];
    comments: Comment[];
    mentionable: User[];
    labels: Label[];
    assignable: User[];
    filters: CardFilters;
}

export default function Show({
    board,
    workspace,
    can_configure,
    can_archive,
    can_manage_cards,
    can_delete_cards,
    columns,
    archived_columns,
    cards: sent,
    archived_cards,
    card,
    following_board,
    following_card,
    favourite,
    members,
    activities,
    comments,
    mentionable,
    labels,
    assignable,
    filters,
}: Props) {
    const cards = useSteadyCards(sent);
    const filtering = isFiltering(filters);
    const query = filterQuery(filters);
    const strip = useStripScroll<HTMLOListElement>();
    const collapsed = useCollapsedColumns(board.id);
    const drag = useBoardDrag({
        cards,
        columns,
        canMoveCards: can_manage_cards && !filtering,
        canMoveColumns: can_configure && !filtering,
        openColumnIds: columns.filter((column) => !collapsed.isCollapsed(column.id)).map((column) => column.id),
    });
    const dragging = drag.activeCard !== null || drag.activeColumn !== null;
    // The drag draws its own movement; everything else the board shows is animated from here.
    const ghosts = useCardMotion(drag.cards, !dragging);
    const [archivedOpen, setArchivedOpen] = useState(false);
    const [shortcutsOpen, setShortcutsOpen] = useState(false);
    const [backgroundPreview, setBackgroundPreview] = useState<BoardBackground | null>(null);
    const background = backgroundPreview ?? board.background;
    // Archived columns only reach admins; the server already leaves them out for everyone else.
    const archivedCount = archived_cards.length + archived_columns.length;

    return (
        <AppLayout variant="full" background={backgroundOf(background)}>
            {echoIsConfigured() && <BoardUpdates board={board} cardId={card?.id ?? null} query={query} />}
            <BoardPresence board={board} cardId={card?.id ?? null}>
                {/* On a coloured board the header and its notes sit on a raised panel, so their text keeps the contrast it has on the neutral page. */}
                <div
                    className={
                        background === 'neutral'
                            ? 'shrink-0'
                            : 'shrink-0 rounded-lg bg-surface-raised/95 px-2.5 py-2 shadow-sm backdrop-blur-sm'
                    }
                >
                    <BoardHeader
                        board={board}
                        workspace={workspace}
                        members={members}
                        favourite={favourite}
                        following={following_board}
                        canArchive={can_archive}
                        canConfigure={can_configure}
                        archivedCount={archivedCount}
                        onOpenArchived={() => setArchivedOpen(true)}
                        onOpenShortcuts={() => setShortcutsOpen(true)}
                        onChangeBackground={() => setBackgroundPreview(board.background)}
                        tools={
                            columns.length > 0 && (
                                <>
                                    <BoardSearch board={board} filters={filters} />
                                    <FilterMenu
                                        board={board}
                                        filters={filters}
                                        labels={labels}
                                        assignable={assignable}
                                    />
                                </>
                            )
                        }
                        viewers={<BoardViewers />}
                    />

                    {columns.length === 0 && !can_configure && (
                        <p className="mt-6 text-sm text-text-muted">Este tablero todavía no tiene columnas.</p>
                    )}

                    <ActiveFilters board={board} filters={filters} labels={labels} assignable={assignable} />

                    {filtering && cards.length === 0 && (
                        <p role="status" className="mt-4 text-sm text-text-muted">
                            Ninguna tarjeta coincide con la búsqueda y los filtros.
                        </p>
                    )}
                    {filtering && can_manage_cards && cards.length > 0 && (
                        <p className="mt-2 text-xs text-text-subtle">
                            Quita los filtros para mover tarjetas arrastrándolas.
                        </p>
                    )}
                </div>

                <ColumnTabs columns={drag.columns} cards={drag.cards} filtering={filtering} strip={strip} />

                <BoardKeyboard
                    board={board}
                    columns={columns}
                    cards={cards}
                    labels={labels}
                    assignable={assignable}
                    canEdit={can_manage_cards}
                    canConfigure={can_configure}
                    dragging={dragging}
                    onShortcuts={() => setShortcutsOpen(true)}
                >
                    <DndContext {...drag.context}>
                        <ol
                            ref={strip}
                            // On a phone each column snaps into place; a drag turns the snap off, or it would
                            // pull the strip back while the card is held at the edge to scroll it.
                            className={`-mx-3 mt-2 flex min-h-0 flex-1 items-start gap-3 overflow-x-auto overscroll-x-contain
                                scroll-px-3 px-3 pb-3 sm:-mx-4 sm:mt-3 sm:snap-none sm:px-4
                                ${dragging ? 'snap-none' : 'snap-x snap-mandatory'}`}
                            aria-label="Columnas"
                        >
                            <SortableContext
                                items={drag.columns.map((column) => columnItemId(column.id))}
                                strategy={noDisplacement}
                            >
                                {drag.columns.map((column, index) => (
                                    <BoardColumn
                                        key={column.id}
                                        column={column}
                                        index={index}
                                        isLast={index === drag.columns.length - 1}
                                        cards={cardsOf(drag.cards, column.id)}
                                        labels={labels}
                                        query={query}
                                        filtering={filtering}
                                        movableCards={drag.canMoveCards && !collapsed.isCollapsed(column.id)}
                                        movableColumn={drag.canMoveColumns}
                                        collapsed={collapsed.isCollapsed(column.id)}
                                        onToggleCollapsed={() => collapsed.toggle(column.id)}
                                        canConfigure={can_configure}
                                        canManageCards={can_manage_cards}
                                    />
                                ))}
                            </SortableContext>
                            {can_configure && (
                                <li className={`relative shrink-0 snap-start ${columnWidth}`}>
                                    <NewColumnForm board={board} />
                                </li>
                            )}
                        </ol>

                        <DragOverlay dropAnimation={drag.dropAnimation}>
                            {drag.activeCard && <CardPreview card={drag.activeCard} labels={labels} query={query} />}
                            {drag.activeColumn && (
                                <ColumnPreview
                                    column={drag.activeColumn}
                                    cards={drag.cards}
                                    labels={labels}
                                    filtering={filtering}
                                />
                            )}
                        </DragOverlay>
                    </DndContext>
                </BoardKeyboard>

                <BackgroundDialog board={board} preview={backgroundPreview} onPreview={setBackgroundPreview} />

                <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

                <ArchivedDialog
                    open={archivedOpen}
                    onClose={() => setArchivedOpen(false)}
                    cards={archived_cards}
                    columns={archived_columns}
                    canRestoreCards={can_manage_cards}
                    canDeleteCards={can_delete_cards}
                />

                <CardGhosts ghosts={ghosts} labels={labels} />

                {card && (
                    <CardPanel
                        key={card.id}
                        board={board}
                        card={card}
                        columns={columns}
                        following={following_card}
                        activities={activities}
                        comments={comments}
                        mentionable={mentionable}
                        labels={labels}
                        assignable={assignable}
                        query={query}
                        canEdit={can_manage_cards}
                        canConfigure={can_configure}
                    />
                )}
            </BoardPresence>
        </AppLayout>
    );
}
