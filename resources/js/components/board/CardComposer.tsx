import { router } from '@inertiajs/react';
import { X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { Card, Column } from '../../types';
import { t, tc } from '../i18n';
import { usePausedLiveUpdates } from '../liveUpdates';
import Button from '../ui/Button';
import IconButton from '../ui/IconButton';
import { compactInputClasses } from '../ui/form';
import { onFailure, toast } from '../ui/Toast';

export type ComposerPlacement = 'top' | 'bottom';

const COMPOSE_EVENT = 'cascadia:compose';

/** Opens the composer at the bottom of a column, as its 'Añadir tarjeta' button does. */
export function openComposer(columnId: number) {
    window.dispatchEvent(new CustomEvent(COMPOSE_EVENT, { detail: { columnId } }));
}

/** Calls back when something asks this column's composer to open. */
export function useComposerRequests(columnId: number, open: () => void) {
    useEffect(() => {
        const listener = (event: Event) => {
            if ((event as CustomEvent<{ columnId: number }>).detail.columnId === columnId) {
                open();
            }
        };
        window.addEventListener(COMPOSE_EVENT, listener);

        return () => window.removeEventListener(COMPOSE_EVENT, listener);
    }, [columnId, open]);
}

interface Props {
    column: Column;
    placement: ComposerPlacement;
    onClose: () => void;
}

/**
 * Adds cards without leaving the keyboard. Enter creates the card and keeps the
 * field for the next one; Escape or a click elsewhere closes it. Pasting several
 * lines offers one card per line.
 */
export default function CardComposer({ column, placement, onClose }: Props) {
    const formName = `new-card-${column.id}`;
    const root = useRef<HTMLFormElement>(null);
    const field = useRef<HTMLTextAreaElement>(null);
    const [title, setTitle] = useState('');
    const [pasted, setPasted] = useState<string[] | null>(null);
    // From the top, each card goes below the ones this composer already added, so a typed list keeps its order.
    const addedAtTop = useRef(0);
    usePausedLiveUpdates();

    useEffect(() => {
        root.current?.scrollIntoView({ block: 'nearest' });
        field.current?.focus();
    }, []);

    useEffect(() => {
        const closeOnOutsideClick = (event: PointerEvent) => {
            if (!root.current?.contains(event.target as Node)) {
                onClose();
            }
        };
        document.addEventListener('pointerdown', closeOnOutsideClick);

        return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
    }, [onClose]);

    useLayoutEffect(() => {
        const textarea = field.current;
        if (textarea) {
            textarea.style.height = 'auto';
            textarea.style.height = `${textarea.scrollHeight}px`;
        }
    }, [title]);

    const create = (titles: string[]) => {
        const wanted = titles.map((line) => line.trim()).filter(Boolean);
        setTitle('');
        setPasted(null);
        field.current?.focus();
        if (wanted.length === 0) {
            return;
        }

        const position = placement === 'top' ? addedAtTop.current : null;
        if (position !== null) {
            addedAtTop.current += wanted.length;
        }

        // The failed cards never took their slots at the top.
        const forgetSlots = () => {
            if (position !== null) {
                addedAtTop.current -= wanted.length;
            }
        };

        router
            .optimistic<{ cards: Card[]; columns: Column[] }>((props) => ({
                cards: withPendingCards(props.cards, column, wanted, position),
                columns: props.columns.map((other) =>
                    other.id === column.id && other.cards_count !== undefined
                        ? { ...other, cards_count: other.cards_count + wanted.length }
                        : other,
                ),
            }))
            .post(
                `/columns/${column.id}/cards`,
                { _form: formName, titles: wanted, position },
                {
                    errorBag: formName,
                    preserveScroll: true,
                    onError: (errors) => {
                        forgetSlots();
                        const reason = Object.values(errors)[0] ?? t('board.composer.default_reason');
                        toast(t('board.composer.failed_because', { title: wanted[0], reason }));
                    },
                    ...onFailure(t('board.composer.failed', { title: wanted[0] }), forgetSlots),
                },
            );
    };

    return (
        <form
            ref={root}
            onSubmit={(event) => {
                event.preventDefault();
                create([title]);
            }}
            onKeyDown={(event) => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    onClose();
                }
            }}
            className={`flex flex-col gap-1.5 ${placement === 'top' ? 'mt-2' : 'mt-2 shrink-0'}`}
        >
            <label htmlFor={`${formName}-${placement}`} className="sr-only">
                {t('board.composer.label', { column: column.name })}
            </label>
            <textarea
                ref={field}
                id={`${formName}-${placement}`}
                rows={1}
                maxLength={255}
                value={title}
                placeholder={t('board.composer.placeholder')}
                onChange={(event) => setTitle(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                        event.preventDefault();
                        create([title]);
                    }
                }}
                onPaste={(event) => {
                    const text = event.clipboardData.getData('text');
                    const box = event.currentTarget;
                    const whole = title.slice(0, box.selectionStart) + text + title.slice(box.selectionEnd);
                    const lines = whole
                        .split(/\r?\n/)
                        .map((line) => line.trim())
                        .filter(Boolean);
                    if (lines.length > 1) {
                        event.preventDefault();
                        setPasted(lines);
                    }
                }}
                className={`${compactInputClasses} max-h-40 w-full resize-none overflow-y-auto shadow-xs`}
            />
            {pasted ? (
                <div role="group" aria-label={t('board.composer.pasted')} className="flex flex-wrap items-center gap-1">
                    <Button variant="primary" size="sm" onClick={() => create(pasted)}>
                        {tc('board.composer.create_many', pasted.length)}
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => create([pasted.join(' ')])}>
                        {t('board.composer.single')}
                    </Button>
                    <IconButton label={t('board.composer.discard')} size="sm" onClick={() => setPasted(null)}>
                        <X aria-hidden="true" className="size-4" />
                    </IconButton>
                </div>
            ) : (
                <div className="flex items-center gap-1">
                    <Button type="submit" variant="primary" size="sm">
                        {t('common.add')}
                    </Button>
                    <IconButton label={t('common.close')} size="sm" onClick={onClose}>
                        <X aria-hidden="true" className="size-4" />
                    </IconButton>
                </div>
            )}
        </form>
    );
}

let nextPendingId = 0;

/** Cards still on their way to the server: negative ids keep them apart from stored ones. */
export function isPending(card: Card) {
    return card.id < 0;
}

/** Puts the pending cards at `position` among the column's cards, or at its end when null. */
function withPendingCards(cards: Card[], column: Column, titles: string[], position: number | null): Card[] {
    const now = new Date().toISOString();
    const pending = titles.map((title) => {
        nextPendingId -= 1;

        return {
            id: nextPendingId,
            column_id: column.id,
            creator_id: 0,
            title,
            description: null,
            position: 0,
            due_at: null,
            archived_at: null,
            cover_colour: null,
            cover_attachment_id: null,
            created_at: now,
            updated_at: now,
        };
    });
    const inColumn = cards.filter((card) => card.column_id === column.id);
    const next = position === null ? undefined : inColumn[position];
    const last = inColumn.at(-1);
    const index = next ? cards.indexOf(next) : last ? cards.indexOf(last) + 1 : cards.length;

    return [...cards.slice(0, index), ...pending, ...cards.slice(index)];
}
