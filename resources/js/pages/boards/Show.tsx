import { echoIsConfigured } from '@laravel/echo-react';
import { useState } from 'react';

import ArchivedDialog from '../../components/board/ArchivedDialog';
import BoardColumn from '../../components/board/BoardColumn';
import BoardFilters, { filterQuery, isFiltering } from '../../components/board/BoardFilters';
import BoardHeader from '../../components/board/BoardHeader';
import BoardUpdates from '../../components/board/BoardUpdates';
import NewColumnForm from '../../components/board/NewColumnForm';
import useCardDrag from '../../components/board/useCardDrag';
import useCollapsedColumns from '../../components/board/useCollapsedColumns';
import useStripScroll from '../../components/board/useStripScroll';
import CardPanel from '../../components/card/CardPanel';
import AppLayout from '../../layouts/AppLayout';
import type { Activity, Board, Card, CardFilters, Column, Comment, Label, User, Workspace } from '../../types';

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
    cards,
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
    const drag = useCardDrag(cards);
    const filtering = isFiltering(filters);
    const query = filterQuery(filters);
    const strip = useStripScroll<HTMLOListElement>();
    const collapsed = useCollapsedColumns(board.id);
    const [archivedOpen, setArchivedOpen] = useState(false);
    // Archived columns only reach admins; the server already leaves them out for everyone else.
    const archivedCount = archived_cards.length + archived_columns.length;

    return (
        <AppLayout variant="full">
            {echoIsConfigured() && <BoardUpdates board={board} query={query} />}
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
            />

            {columns.length === 0 && !can_configure && (
                <p className="mt-6 text-sm text-text-muted">Este tablero todavía no tiene columnas.</p>
            )}

            {columns.length > 0 && (
                <BoardFilters board={board} filters={filters} labels={labels} assignable={assignable} />
            )}

            {filtering && cards.length === 0 && (
                <p role="status" className="mt-4 text-sm text-text-muted">
                    Ninguna tarjeta coincide con la búsqueda y los filtros.
                </p>
            )}
            {filtering && can_manage_cards && cards.length > 0 && (
                <p className="mt-2 text-xs text-text-subtle">Quita los filtros para mover tarjetas arrastrándolas.</p>
            )}

            <ol
                ref={strip}
                className="-mx-3 mt-3 flex min-h-0 flex-1 snap-x items-start gap-3 overflow-x-auto scroll-px-3 px-3 pb-3
                    sm:-mx-4 sm:snap-none sm:px-4"
                aria-label="Columnas"
            >
                {columns.map((column, index) => (
                    <BoardColumn
                        key={column.id}
                        column={column}
                        index={index}
                        isLast={index === columns.length - 1}
                        cards={cards.filter((card) => card.column_id === column.id)}
                        labels={labels}
                        query={query}
                        filtering={filtering}
                        drag={can_manage_cards && !filtering ? drag : null}
                        collapsed={collapsed.isCollapsed(column.id)}
                        onToggleCollapsed={() => collapsed.toggle(column.id)}
                        canConfigure={can_configure}
                        canManageCards={can_manage_cards}
                    />
                ))}
                {can_configure && (
                    <li className="relative w-72 shrink-0 snap-start">
                        <NewColumnForm board={board} />
                    </li>
                )}
            </ol>

            <ArchivedDialog
                open={archivedOpen}
                onClose={() => setArchivedOpen(false)}
                cards={archived_cards}
                columns={archived_columns}
                canRestoreCards={can_manage_cards}
                canDeleteCards={can_delete_cards}
            />

            {card && (
                <CardPanel
                    key={card.id}
                    board={board}
                    card={card}
                    following={following_card}
                    activities={activities}
                    comments={comments}
                    mentionable={mentionable}
                    labels={labels}
                    assignable={assignable}
                    query={query}
                    canEdit={can_manage_cards}
                />
            )}
        </AppLayout>
    );
}
