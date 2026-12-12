import { usePage } from '@inertiajs/react';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import type { Board, Card, Column, Label, SharedProps, User } from '../../types';
import { toggleAssignee } from '../card/CardAssigneesEditor';
import { archiveCard } from './archiveCard';
import { openComposer } from './CardComposer';
import QuickEdit, { type QuickPicker } from './QuickEdit';

interface BoardKeys {
    canEdit: boolean;
    /** Whether this card's link is the board's one stop in the Tab order. */
    isTabStop: (cardId: number) => boolean;
    focused: (cardId: number) => void;
    hovered: (cardId: number | null) => void;
    quickEdit: (cardId: number, picker?: QuickPicker) => void;
}

const BoardKeysContext = createContext<BoardKeys | null>(null);

/** The board's keyboard, for a tile; null outside a board, as in a drag preview's own tree. */
export function useBoardKeys(): BoardKeys | null {
    return useContext(BoardKeysContext);
}

interface Props {
    board: Board;
    columns: Column[];
    cards: Card[];
    labels: Label[];
    assignable: User[];
    canEdit: boolean;
    canConfigure: boolean;
    /** No shortcut while a card or a column is being dragged: the arrows and Space are the drag's. */
    dragging: boolean;
    onShortcuts: () => void;
    children: ReactNode;
}

const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

/**
 * Runs the board from the keyboard. The card links take one Tab stop between
 * them and the arrows walk them (a roving focus); the letter shortcuts act on
 * the card with the focus or, failing that, the one under the mouse.
 */
export default function BoardKeyboard({
    board,
    columns,
    cards,
    labels,
    assignable,
    canEdit,
    canConfigure,
    dragging,
    onShortcuts,
    children,
}: Props) {
    const me = usePage<SharedProps>().props.auth.user;
    const [current, setCurrent] = useState<number | null>(null);
    const [editing, setEditing] = useState<{ cardId: number; picker: QuickPicker | null } | null>(null);
    const hover = useRef<number | null>(null);
    // Whichever of the mouse and the focus reached a card last picks the card a letter acts on.
    const pointedLast = useRef(false);

    const stored = cards.filter((card) => card.id > 0);
    const firstCard = columns
        .map((column) => stored.find((card) => card.column_id === column.id))
        .find((card) => card !== undefined);
    const tabStop = stored.some((card) => card.id === current) ? current : (firstCard?.id ?? null);

    const quickEdit = useCallback(
        (cardId: number, picker: QuickPicker | null = null) => setEditing({ cardId, picker }),
        [],
    );

    const keys = useMemo<BoardKeys>(
        () => ({
            canEdit,
            isTabStop: (cardId) => cardId === tabStop,
            focused: (cardId) => {
                pointedLast.current = false;
                setCurrent(cardId);
            },
            hovered: (cardId) => {
                hover.current = cardId;
                pointedLast.current = cardId !== null;
            },
            quickEdit,
        }),
        [canEdit, tabStop, quickEdit],
    );

    // The listener is added once; it reads what it needs from here.
    const latest = useRef({ stored, canEdit, dragging, me, assignable, onShortcuts });
    latest.current = { stored, canEdit, dragging, me, assignable, onShortcuts };

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            const { stored, canEdit, dragging, me, assignable, onShortcuts } = latest.current;
            if (
                event.defaultPrevented ||
                event.metaKey ||
                event.ctrlKey ||
                event.altKey ||
                dragging ||
                isTyping(event.target) ||
                document.querySelector('dialog[open], [popover="auto"]:popover-open')
            ) {
                return;
            }

            const focus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            if (event.key === '?') {
                event.preventDefault();
                onShortcuts();
                return;
            }
            if (ARROWS.includes(event.key) && focus?.matches('[data-card-link]')) {
                event.preventDefault();
                pointedLast.current = false;
                walk(focus, event.key);
                return;
            }

            const tile = focus?.closest<HTMLElement>('[data-card-id]');
            const pointed = pointedLast.current ? hover.current : null;
            const id = pointed ?? (tile ? Number(tile.dataset.cardId) : hover.current);
            const card = stored.find((other) => other.id === id);
            if (!card || !canEdit) {
                return;
            }

            switch (event.key) {
                case 'e':
                    quickEdit(card.id);
                    break;
                case 'l':
                    quickEdit(card.id, 'labels');
                    break;
                case 'd':
                    quickEdit(card.id, 'due');
                    break;
                case 'c':
                    archiveCard(card);
                    break;
                case 'n':
                    openComposer(card.column_id);
                    break;
                case ' ': {
                    // Space presses a focused button, the grip that picks a card up among them.
                    if (focus && focus !== document.body && !focus.matches('[data-card-link]') && isControl(focus)) {
                        return;
                    }
                    const assigned = card.assignees?.some((user) => user.id === me?.id);
                    if (!me || (!assigned && !assignable.some((user) => user.id === me.id))) {
                        return;
                    }
                    toggleAssignee(card, me);
                    break;
                }
                default:
                    return;
            }
            event.preventDefault();
        };
        window.addEventListener('keydown', onKeyDown);

        return () => window.removeEventListener('keydown', onKeyDown);
    }, [quickEdit]);

    const editedCard = editing ? stored.find((card) => card.id === editing.cardId) : undefined;

    return (
        <BoardKeysContext.Provider value={keys}>
            {children}
            {editing && editedCard && (
                <QuickEdit
                    key={editing.cardId}
                    card={editedCard}
                    board={board}
                    columns={columns}
                    labels={labels}
                    assignable={assignable}
                    canConfigure={canConfigure}
                    picker={editing.picker}
                    onClose={() => setEditing(null)}
                />
            )}
        </BoardKeysContext.Provider>
    );
}

export function isTyping(target: EventTarget | null): boolean {
    return (
        target instanceof HTMLElement &&
        (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
    );
}

function isControl(element: HTMLElement): boolean {
    return element.matches('button, a[href], summary, [role="button"], [tabindex]:not([tabindex="-1"])');
}

/** Up and down stay in the column; left and right go to the nearest card of the next column that has any. */
function walk(link: HTMLElement, key: string) {
    const linksOf = (element: Element) => [...element.querySelectorAll<HTMLElement>('[data-card-link]')];
    const column = link.closest('[data-column-id]');
    if (!column) {
        return;
    }
    const inColumn = linksOf(column);
    const index = inColumn.indexOf(link);

    if (key === 'ArrowUp' || key === 'ArrowDown') {
        inColumn[index + (key === 'ArrowDown' ? 1 : -1)]?.focus();
        return;
    }

    const columns = [...document.querySelectorAll('[data-column-id]')].filter(
        (other) => other === column || linksOf(other).length > 0,
    );
    const next = columns[columns.indexOf(column) + (key === 'ArrowRight' ? 1 : -1)];
    if (next) {
        const links = linksOf(next);
        links[Math.min(index, links.length - 1)].focus();
    }
}
