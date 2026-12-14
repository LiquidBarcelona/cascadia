import { router } from '@inertiajs/react';

import type { Column } from '../../types';
import { t } from '../i18n';
import { onFailure, toast } from '../ui/Toast';

/**
 * Archives a column with its cards and offers to undo it. The toast carries the
 * very words of the server's flash, so the flash that follows is not shown twice.
 */
export function archiveColumn(column: Column, index: number) {
    const withdraw = toast(t('status.column_archived', { column: column.name }), 'success', {
        label: t('common.undo'),
        run: () => restore(column, index),
    });

    router
        .optimistic<{ columns: Column[] }>((props) => ({
            columns: props.columns.filter((other) => other.id !== column.id),
        }))
        .post(
            `/columns/${column.id}/archive`,
            {},
            {
                preserveScroll: true,
                ...onFailure(t('board.archive.column_not_archived', { column: column.name }), withdraw),
            },
        );
}

/** A restored column goes to the right end of the board: put it back where it was. */
function restore(column: Column, index: number) {
    const failed = onFailure(`${t('board.archive.column_not_restored', { column: column.name })}.`);

    router.delete(`/columns/${column.id}/archive`, {
        preserveScroll: true,
        ...failed,
        onSuccess: () =>
            router.put(`/columns/${column.id}/position`, { position: index }, { preserveScroll: true, ...failed }),
    });
}
