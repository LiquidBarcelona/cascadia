import { router } from '@inertiajs/react';

import type { Card, Label } from '../../types';
import { t } from '../i18n';
import { toast } from '../ui/Toast';

interface CardProps {
    card: Card | null;
    cards: Card[];
    labels: Label[];
}

interface Change {
    method: 'post' | 'put' | 'delete';
    url: string;
    data?: Record<string, string | number | boolean>;
    /** What the open card and its tile look like once the server agrees. */
    apply: (card: Card) => Card;
    /** Extra board labels to show at once: a label the picker is creating. */
    labels?: (labels: Label[]) => Label[];
    /** Starts the toast that says what did not happen, e.g. «No se ha asignado a Ana». */
    failure: string;
    /** Offers 'Deshacer' in a toast saying `message`; undoing sends `change`. */
    undo?: { message: string; change: Change };
}

/**
 * Sends a change to one card property and shows it on the open card and its
 * tile right away. Inertia puts the old props back if the request fails; the
 * toast says so, since the picker that sent it may already be closed.
 */
export function changeCard(card: Card, { method, url, data = {}, apply, labels, failure, undo }: Change) {
    const withdraw = undo
        ? toast(undo.message, 'success', { label: t('common.undo'), run: () => changeCard(card, undo.change) })
        : () => {};
    const fail = (reason?: string) => {
        withdraw();
        toast(reason ? `${failure}: ${reason}` : `${failure}.`);
    };

    const request = router.optimistic<CardProps>((props) => ({
        card: props.card?.id === card.id ? apply(props.card) : props.card,
        cards: props.cards.map((tile) => (tile.id === card.id ? apply(tile) : tile)),
        labels: labels ? labels(props.labels) : props.labels,
    }));
    const options = {
        preserveScroll: true,
        onError: (errors: Record<string, string>) => fail(Object.values(errors)[0]),
        onHttpException: () => {
            fail();

            // Ours, not Inertia's error page over the board.
            return false;
        },
        onNetworkError: () => {
            fail(t('card.changes.offline'));

            return false;
        },
    };

    if (method === 'delete') {
        request.delete(url, options);
    } else {
        request[method](url, data, options);
    }
}
