import { router } from '@inertiajs/react';

import type { Card } from '../../types';
import { onFailure, toast } from '../ui/Toast';

/**
 * Archives a card from the board and offers to undo it. The toast carries the
 * very words of the server's flash, so the flash that follows is not shown twice.
 */
export function archiveCard(card: Card) {
    // The move API wants an index among the column's active cards, and positions keep the gaps
    // archived cards leave, so the index is taken from the board as the card leaves it.
    let index = card.position;
    const withdraw = toast(`Has archivado la tarjeta ${card.title}.`, 'success', {
        label: 'Deshacer',
        run: () => restore(card, index),
    });

    router
        .optimistic<{ cards: Card[] }>((props) => {
            index = props.cards.filter(
                (tile) => tile.id > 0 && tile.column_id === card.column_id && tile.position < card.position,
            ).length;

            return { cards: props.cards.filter((tile) => tile.id !== card.id) };
        })
        .post(
            `/cards/${card.id}/archive`,
            {},
            { preserveScroll: true, ...onFailure('No se ha archivado la tarjeta.', withdraw) },
        );
}

/** A restored card goes to the bottom of its column: put it back where it was. */
function restore(card: Card, index: number) {
    const failed = onFailure(`No se ha restaurado la tarjeta ${card.title}.`);

    router.delete(`/cards/${card.id}/archive`, {
        preserveScroll: true,
        ...failed,
        onSuccess: () =>
            router.put(
                `/cards/${card.id}/position`,
                { column_id: card.column_id, position: index },
                { preserveScroll: true, ...failed },
            ),
    });
}
