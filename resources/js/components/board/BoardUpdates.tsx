import { router } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';
import { useCallback, useEffect, useRef } from 'react';

import type { Board } from '../../types';
import { forgetLiveUpdate, whenLiveUpdatesResume } from '../liveUpdates';

/** The props a board event can change; a reload asks for these and nothing else. */
type BoardProp =
    | 'board'
    | 'columns'
    | 'archived_columns'
    | 'cards'
    | 'archived_cards'
    | 'card'
    | 'activities'
    | 'comments';

/** A burst of events — a column archived, a list of cards pasted — becomes one request. */
const COALESCE = 120;

interface Props {
    board: Board;
    /** The card open in the dialog, whose own props only a change to that card refreshes. */
    cardId: number | null;
    query: string;
}

/**
 * Brings other people's changes onto the board.
 *
 * Every event carries ids only, so the page asks the server for the props that
 * event can have changed and keeps the rest. Requests close together are
 * merged, and a reload waits while a composer, a picker or an unsaved field is
 * open rather than pulling the ground from under it.
 */
export default function BoardUpdates({ board, cardId, query }: Props) {
    const pending = useRef(new Set<BoardProp>());
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const open = useRef(cardId);
    open.current = cardId;
    // The Echo callbacks are bound once, so what changes between renders is read through a ref.
    const filters = useRef(query);
    filters.current = query;

    const flush = useCallback(() => {
        if (pending.current.size === 0) {
            return;
        }
        const only = [...pending.current];
        pending.current.clear();
        router.reload({ only });
    }, []);

    const ask = useCallback(
        (...props: BoardProp[]) => {
            props.forEach((prop) => pending.current.add(prop));
            if (timer.current) {
                clearTimeout(timer.current);
            }
            timer.current = setTimeout(() => whenLiveUpdatesResume(flush), COALESCE);
        },
        [flush],
    );

    // On the way out, a reload queued behind an open panel is no longer this page's business.
    useEffect(
        () => () => {
            if (timer.current) {
                clearTimeout(timer.current);
            }
            forgetLiveUpdate(flush);
        },
        [flush],
    );

    /** The open card's own props, when the event is about that card. */
    const askForOpenCard = useCallback(
        (cardId: number, ...props: BoardProp[]) => {
            if (open.current === cardId) {
                ask(...props);
            }
        },
        [ask],
    );

    const channel = `boards.${board.id}`;

    useEcho<{ card_id: number }>(channel, ['CardCreated', 'CardMoved'], ({ card_id }) => {
        ask('cards', 'columns');
        askForOpenCard(card_id, 'card', 'activities');
    });

    useEcho<{ card_id: number }>(channel, ['CardArchived', 'CardRestored'], ({ card_id }) => {
        ask('cards', 'archived_cards', 'columns');
        askForOpenCard(card_id, 'card', 'activities');
    });

    useEcho<{ card_id: number }>(channel, 'CardUpdated', ({ card_id }) => {
        ask('cards');
        askForOpenCard(card_id, 'card', 'activities', 'comments');
    });

    useEcho(channel, 'BoardUpdated', () => ask('board'));

    // A column archived hides its cards, and a restored one brings them back.
    useEcho(channel, 'ColumnsChanged', () => ask('columns', 'archived_columns', 'cards'));

    useEcho<{ card_id: number }>(channel, 'CardDeleted', ({ card_id }) => {
        // The open card's own URL is now a 404, so it cannot be reloaded.
        if (window.location.pathname === `/cards/${card_id}`) {
            router.visit(`/boards/${board.id}${filters.current}`);
        } else {
            ask('cards', 'archived_cards', 'columns');
        }
    });

    return null;
}
