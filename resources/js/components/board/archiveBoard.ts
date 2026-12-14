import { router } from '@inertiajs/react';

import type { Board } from '../../types';
import { t } from '../i18n';
import { onFailure, toast } from '../ui/Toast';

/**
 * Archives a board and offers to undo it from the workspace page it lands on.
 * The toast carries the very words of the server's flash, so the flash that
 * follows is not shown twice.
 */
export function archiveBoard(board: Board) {
    const withdraw = toast(t('status.board_archived', { board: board.name }), 'success', {
        label: t('common.undo'),
        run: () =>
            router.delete(
                `/boards/${board.id}/archive`,
                onFailure(`${t('board.archive.board_not_restored', { board: board.name })}.`),
            ),
    });

    router.post(
        `/boards/${board.id}/archive`,
        {},
        onFailure(t('board.archive.board_not_archived', { board: board.name }), withdraw),
    );
}
