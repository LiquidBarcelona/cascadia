import { router } from '@inertiajs/react';

import type { Card } from '../../types';
import { toast } from '../ui/Toast';

/**
 * Archives a card from the board and offers to undo it. The toast carries the
 * very words of the server's flash, so the flash that follows is not shown twice.
 */
export function archiveCard(card: Card) {
    toast(`Has archivado la tarjeta ${card.title}.`, 'success', { label: 'Deshacer', run: () => restore(card) });

    router
        .optimistic<{ cards: Card[] }>((props) => ({ cards: props.cards.filter((tile) => tile.id !== card.id) }))
        .post(
            `/cards/${card.id}/archive`,
            {},
            { preserveScroll: true, onHttpException: failed, onNetworkError: failed },
        );
}

function failed() {
    toast('No se ha archivado la tarjeta.');

    return false;
}

/** A restored card goes to the bottom of its column: put it back where it was. */
function restore(card: Card) {
    router.delete(`/cards/${card.id}/archive`, {
        preserveScroll: true,
        onSuccess: () =>
            router.put(
                `/cards/${card.id}/position`,
                { column_id: card.column_id, position: card.position },
                { preserveScroll: true },
            ),
    });
}
