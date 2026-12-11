import { echoIsConfigured } from '@laravel/echo-react';

import ArchivedCards from '../../components/board/ArchivedCards';
import ArchivedColumns from '../../components/board/ArchivedColumns';
import BoardColumn from '../../components/board/BoardColumn';
import BoardFilters, { filterQuery, isFiltering } from '../../components/board/BoardFilters';
import BoardHeader from '../../components/board/BoardHeader';
import BoardUpdates from '../../components/board/BoardUpdates';
import NewColumnForm from '../../components/board/NewColumnForm';
import useCardDrag from '../../components/board/useCardDrag';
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

    return (
        <AppLayout>
            {echoIsConfigured() && <BoardUpdates board={board} query={query} />}
            <BoardHeader
                board={board}
                workspace={workspace}
                following={following_board}
                canArchive={can_archive}
                canConfigure={can_configure}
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

            <ol className="mt-4 flex snap-x items-start gap-3 overflow-x-auto pb-4" aria-label="Columnas">
                {columns.map((column, index) => (
                    <BoardColumn
                        key={column.id}
                        column={column}
                        index={index}
                        isLast={index === columns.length - 1}
                        cards={cards.filter((card) => card.column_id === column.id)}
                        labels={labels}
                        query={query}
                        drag={can_manage_cards && !filtering ? drag : null}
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

            {archived_cards.length > 0 && (
                <ArchivedCards cards={archived_cards} canRestore={can_manage_cards} canDelete={can_delete_cards} />
            )}

            {can_configure && archived_columns.length > 0 && <ArchivedColumns columns={archived_columns} />}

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
