import { Link } from '@inertiajs/react';
import { Archive, ArrowLeft, ArrowRight, Minimize2, MoreHorizontal, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';

import type { Column } from '../../types';
import InlineNameForm from '../InlineNameForm';
import { iconButtonClasses } from '../ui/IconButton';
import Menu, { MenuItem, MenuSeparator, menuItemClasses } from '../ui/Menu';
import Tooltip from '../ui/Tooltip';
import DragGrip from './DragGrip';
import { columnItemId, type DragHandle, gripId } from './dragItems';

interface Props {
    column: Column;
    index: number;
    isLast: boolean;
    visible: number;
    total: number;
    filtering: boolean;
    canConfigure: boolean;
    canManageCards: boolean;
    onAddCard: () => void;
    onCollapse: () => void;
    /** Board admins drag the header to reorder the columns. */
    drag: DragHandle | null;
}

export default function ColumnHeader({
    column,
    index,
    isLast,
    visible,
    total,
    filtering,
    canConfigure,
    canManageCards,
    onAddCard,
    onCollapse,
    drag,
}: Props) {
    const [renaming, setRenaming] = useState(false);
    const { onKeyDown: _ignored, ...pointer } = drag?.listeners ?? {};

    return (
        <div className="flex items-start gap-1.5 pl-1" {...(drag && !renaming ? pointer : {})}>
            {drag && (
                <DragGrip
                    id={gripId(columnItemId(column.id))}
                    handle={drag}
                    label={`Mover la columna ${column.name}`}
                    className="mt-1"
                />
            )}
            {renaming ? (
                <InlineNameForm
                    action={`/columns/${column.id}`}
                    errorBag={`column-${column.id}`}
                    id={`column-${column.id}-name`}
                    label="Nombre de la columna"
                    name={column.name}
                    inputClassName="w-full font-semibold"
                    className="flex-1"
                    onDone={() => setRenaming(false)}
                />
            ) : (
                <>
                    <ColumnName column={column} canRename={canConfigure} onRename={() => setRenaming(true)} />
                    <CardCount visible={visible} total={total} filtering={filtering} className="mt-1.5" />
                </>
            )}
            <Menu
                label={`Acciones de ${column.name}`}
                trigger={({ ref, open, toggle }) => (
                    <Tooltip label="Acciones de la columna" align="end">
                        <button
                            ref={ref}
                            type="button"
                            onClick={toggle}
                            aria-expanded={open}
                            aria-haspopup="true"
                            aria-label={`Acciones de la columna ${column.name}`}
                            className={iconButtonClasses({ size: 'sm' })}
                        >
                            <MoreHorizontal aria-hidden="true" className="size-4" />
                        </button>
                    </Tooltip>
                )}
            >
                {({ close }) => (
                    <>
                        {canManageCards && (
                            <MenuItem
                                onClick={() => {
                                    close();
                                    onAddCard();
                                }}
                            >
                                <Plus aria-hidden="true" className="size-4 text-text-subtle" />
                                Añadir tarjeta
                            </MenuItem>
                        )}
                        {canConfigure && (
                            <>
                                <MoveItem
                                    column={column}
                                    position={index - 1}
                                    disabled={index === 0}
                                    label="Mover a la izquierda"
                                >
                                    <ArrowLeft aria-hidden="true" className="size-4 text-text-subtle" />
                                </MoveItem>
                                <MoveItem
                                    column={column}
                                    position={index + 1}
                                    disabled={isLast}
                                    label="Mover a la derecha"
                                >
                                    <ArrowRight aria-hidden="true" className="size-4 text-text-subtle" />
                                </MoveItem>
                            </>
                        )}
                        <MenuItem
                            onClick={() => {
                                close();
                                onCollapse();
                            }}
                        >
                            <Minimize2 aria-hidden="true" className="size-4 text-text-subtle" />
                            Contraer columna
                        </MenuItem>
                        {canConfigure && (
                            <>
                                <MenuSeparator />
                                <Link
                                    href={`/columns/${column.id}/archive`}
                                    method="post"
                                    as="button"
                                    preserveScroll
                                    onBefore={() =>
                                        total === 0 ||
                                        confirm(
                                            `¿Archivar la columna «${column.name}» con ${total === 1 ? 'su tarjeta' : `sus ${total} tarjetas`}? Podrás restaurarla.`,
                                        )
                                    }
                                    className={menuItemClasses}
                                >
                                    <Archive aria-hidden="true" className="size-4 text-text-subtle" />
                                    Archivar columna
                                </Link>
                            </>
                        )}
                    </>
                )}
            </Menu>
        </div>
    );
}

const nameClasses = 'truncate text-sm font-semibold';

function ColumnName({ column, canRename, onRename }: { column: Column; canRename: boolean; onRename: () => void }) {
    if (!canRename) {
        return <h2 className={`min-w-0 flex-1 py-1 ${nameClasses}`}>{column.name}</h2>;
    }

    return (
        <h2 className="flex min-w-0 flex-1">
            <button
                type="button"
                onClick={onRename}
                aria-label={`${column.name}: cambiar el nombre`}
                className="group/name -ml-1 flex min-w-0 cursor-text items-center gap-1.5 rounded-md px-1 py-1 text-left
                    transition-colors hover:bg-surface-hover"
            >
                <span className={nameClasses}>{column.name}</span>
                <Pencil
                    aria-hidden="true"
                    className="size-3 shrink-0 text-text-subtle opacity-0 transition-opacity group-hover/name:opacity-100"
                />
            </button>
        </h2>
    );
}

interface CardCountProps {
    visible: number;
    total: number;
    filtering: boolean;
    className?: string;
}

/** The cards a column holds; while filtering, how many of them match ("3 de 12"). */
export function CardCount({ visible, total, filtering, className = '' }: CardCountProps) {
    const text = filtering ? `${visible} de ${total}` : `${visible}`;
    const noun = (filtering ? total : visible) === 1 ? 'tarjeta' : 'tarjetas';

    return (
        <span className={`shrink-0 text-xs tabular-nums text-text-subtle ${className}`}>
            {text}
            <span className="sr-only"> {noun}</span>
        </span>
    );
}

interface MoveItemProps {
    column: Column;
    position: number;
    disabled: boolean;
    label: string;
    children: React.ReactNode;
}

function MoveItem({ column, position, disabled, label, children }: MoveItemProps) {
    return (
        <Link
            href={`/columns/${column.id}/position`}
            method="put"
            data={{ position }}
            as="button"
            preserveScroll
            disabled={disabled}
            aria-label={`${label}: ${column.name}`}
            className={`${menuItemClasses} disabled:pointer-events-none disabled:opacity-40`}
        >
            {children}
            {label}
        </Link>
    );
}
