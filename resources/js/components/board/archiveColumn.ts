import { router } from '@inertiajs/react';

import type { Column } from '../../types';
import { onFailure, toast } from '../ui/Toast';

/**
 * Archives a column with its cards and offers to undo it. The toast carries the
 * very words of the server's flash, so the flash that follows is not shown twice.
 */
export function archiveColumn(column: Column, index: number) {
    const withdraw = toast(`Has archivado la columna ${column.name}.`, 'success', {
        label: 'Deshacer',
        run: () => restore(column, index),
    });

    router
        .optimistic<{ columns: Column[] }>((props) => ({
            columns: props.columns.filter((other) => other.id !== column.id),
        }))
        .post(
            `/columns/${column.id}/archive`,
            {},
            { preserveScroll: true, ...onFailure(`No se ha archivado la columna ${column.name}.`, withdraw) },
        );
}

/** A restored column goes to the right end of the board: put it back where it was. */
function restore(column: Column, index: number) {
    const failed = onFailure(`No se ha restaurado la columna ${column.name}.`);

    router.delete(`/columns/${column.id}/archive`, {
        preserveScroll: true,
        ...failed,
        onSuccess: () =>
            router.put(`/columns/${column.id}/position`, { position: index }, { preserveScroll: true, ...failed }),
    });
}
