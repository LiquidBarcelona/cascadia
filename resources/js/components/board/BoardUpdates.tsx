import { router } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';

import type { Board } from '../../types';

export default function BoardUpdates({ board, query }: { board: Board; query: string }) {
    const reload = () =>
        router.reload({
            only: ['columns', 'archived_columns', 'cards', 'archived_cards', 'card', 'activities', 'comments'],
        });

    useEcho(
        `boards.${board.id}`,
        ['CardCreated', 'CardMoved', 'CardArchived', 'CardRestored', 'CardUpdated', 'ColumnsChanged'],
        reload,
    );
    useEcho<{ card_id: number }>(`boards.${board.id}`, 'CardDeleted', ({ card_id }) => {
        // The open card's own URL is now a 404, so it cannot be reloaded.
        if (window.location.pathname === `/cards/${card_id}`) {
            router.visit(`/boards/${board.id}${query}`);
        } else {
            reload();
        }
    });

    return null;
}
