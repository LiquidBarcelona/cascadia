import { router } from '@inertiajs/react';
import { Check, ChevronDown } from 'lucide-react';

import type { Card, Column } from '../../types';
import Menu, { MenuItem } from '../ui/Menu';
import Tooltip from '../ui/Tooltip';

interface Props {
    card: Card;
    columns: Column[];
    canEdit: boolean;
}

const nameClasses =
    'inline-flex max-w-44 items-center gap-1 truncate rounded-md border border-border bg-surface-raised ' +
    'px-2 py-0.5 text-xs font-medium text-text-muted';

/** The column the card sits in, and — for members — the way to move it to another one. */
export default function CardMoveMenu({ card, columns, canEdit }: Props) {
    const current = card.column;
    if (!current) {
        return null;
    }

    const elsewhere = columns.filter((column) => column.id !== current.id);
    if (!canEdit || card.archived_at || elsewhere.length === 0) {
        return <span className={nameClasses}>{current.name}</span>;
    }

    const move = (column: Column) =>
        router.put(
            `/cards/${card.id}/position`,
            // The bottom of the target column, where a card dropped by hand would land.
            { column_id: column.id, position: column.cards_count ?? 0 },
            { preserveScroll: true },
        );

    return (
        <Menu
            label={`Mover «${card.title}» a otra columna`}
            align="start"
            trigger={({ ref, open, toggle }) => (
                <Tooltip label="Mover a otra columna" align="start">
                    <button
                        ref={ref}
                        type="button"
                        onClick={toggle}
                        aria-expanded={open}
                        aria-haspopup="true"
                        className={`${nameClasses} cursor-pointer transition-colors hover:bg-surface-hover
                            hover:text-text`}
                    >
                        <span className="truncate">{current.name}</span>
                        <ChevronDown aria-hidden="true" className="size-3 shrink-0" />
                    </button>
                </Tooltip>
            )}
        >
            {({ close }) => (
                <>
                    {columns.map((column) => (
                        <MenuItem
                            key={column.id}
                            aria-current={column.id === current.id || undefined}
                            onClick={() => {
                                close();
                                if (column.id !== current.id) {
                                    move(column);
                                }
                            }}
                        >
                            {column.id === current.id ? (
                                <Check aria-hidden="true" className="size-4 text-text-subtle" />
                            ) : (
                                <span aria-hidden="true" className="size-4 shrink-0" />
                            )}
                            <span className="truncate">{column.name}</span>
                        </MenuItem>
                    ))}
                </>
            )}
        </Menu>
    );
}
