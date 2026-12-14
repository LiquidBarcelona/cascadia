import { type RefObject, useEffect, useRef, useState } from 'react';

import type { Card, Column } from '../../types';
import { t } from '../i18n';
import { CardCount } from './ColumnHeader';
import { cardsOf } from './dragItems';

interface Props {
    columns: Column[];
    cards: Card[];
    filtering: boolean;
    /** The column strip the tabs scroll. */
    strip: RefObject<HTMLOListElement | null>;
}

/**
 * A phone shows one column at a time; this row names them all and jumps to the
 * one tapped. The tab of the column in view follows the strip as it is swiped.
 */
export default function ColumnTabs({ columns, cards, filtering, strip }: Props) {
    const [current, setCurrent] = useState<number | null>(columns[0]?.id ?? null);
    const row = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const element = strip.current;
        if (!element) {
            return;
        }

        let frame = 0;
        const read = () => {
            frame = 0;
            const left = element.getBoundingClientRect().left;
            let nearest: { id: number; distance: number } | null = null;
            for (const item of element.querySelectorAll<HTMLElement>(':scope > [data-column-id]')) {
                const distance = Math.abs(item.getBoundingClientRect().left - left);
                if (!nearest || distance < nearest.distance) {
                    nearest = { id: Number(item.dataset.columnId), distance };
                }
            }
            setCurrent(nearest?.id ?? null);
        };
        const scrolled = () => {
            frame ||= requestAnimationFrame(read);
        };

        read();
        element.addEventListener('scroll', scrolled, { passive: true });

        return () => {
            element.removeEventListener('scroll', scrolled);
            cancelAnimationFrame(frame);
        };
    }, [strip, columns.length]);

    // Keep the tab of the column in view inside the row, which scrolls on its own when the names don't fit.
    useEffect(() => {
        const tab = row.current?.querySelector<HTMLElement>('[aria-current="true"]');
        const container = row.current;
        if (tab && container) {
            container.scrollTo({ left: tab.offsetLeft - container.clientWidth / 2 + tab.offsetWidth / 2 });
        }
    }, [current]);

    const show = (columnId: number) => {
        const item = strip.current?.querySelector<HTMLElement>(`:scope > [data-column-id="${columnId}"]`);
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        item?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', inline: 'start', block: 'nearest' });
        setCurrent(columnId);
    };

    if (columns.length < 2) {
        return null;
    }

    return (
        <nav aria-label={t('board.column.tabs')} className="sticky top-0 z-10 -mx-3 mt-2 shrink-0 sm:hidden">
            <div ref={row} className="flex gap-1.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none]">
                {columns.map((column) => {
                    const visible = cardsOf(cards, column.id).length;

                    return (
                        <button
                            key={column.id}
                            type="button"
                            onClick={() => show(column.id)}
                            aria-current={current === column.id ? 'true' : undefined}
                            className="flex min-h-11 max-w-48 shrink-0 cursor-pointer items-center gap-1.5 rounded-full
                                border border-border bg-surface-raised px-3 text-sm font-medium text-text-muted
                                transition-colors aria-[current=true]:border-accent-border
                                aria-[current=true]:bg-accent-soft aria-[current=true]:text-accent-text"
                        >
                            <span className="truncate">{column.name}</span>
                            <CardCount visible={visible} total={column.cards_count ?? visible} filtering={filtering} />
                        </button>
                    );
                })}
            </div>
        </nav>
    );
}
