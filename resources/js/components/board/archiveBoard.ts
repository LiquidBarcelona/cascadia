import { router } from '@inertiajs/react';

import type { Board } from '../../types';
import { onFailure, toast } from '../ui/Toast';

/**
 * Archives a board and offers to undo it from the workspace page it lands on.
 * The toast carries the very words of the server's flash, so the flash that
 * follows is not shown twice.
 */
export function archiveBoard(board: Board) {
    const withdraw = toast(`Has archivado el tablero ${board.name}.`, 'success', {
        label: 'Deshacer',
        run: () =>
            router.delete(`/boards/${board.id}/archive`, onFailure(`No se ha restaurado el tablero ${board.name}.`)),
    });

    router.post(`/boards/${board.id}/archive`, {}, onFailure(`No se ha archivado el tablero ${board.name}.`, withdraw));
}
