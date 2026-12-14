import { Link } from '@inertiajs/react';
import { Archive, ArrowLeft, ArrowRight, Minimize2, MoreHorizontal, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';

import type { Column } from '../../types';
import { t, tc } from '../i18n';
import InlineNameForm from '../InlineNameForm';
import { iconButtonClasses } from '../ui/IconButton';
import Menu, { MenuItem, MenuSeparator, menuItemClasses } from '../ui/Menu';
import Tooltip from '../ui/Tooltip';
import { archiveColumn } from './archiveColumn';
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
                    label={t('board.column.move', { column: column.name })}
                    className="mt-1"
                />
            )}
            {renaming ? (
                <InlineNameForm
                    action={`/columns/${column.id}`}
                    errorBag={`column-${column.id}`}
                    id={`column-${column.id}-name`}
                    label={t('board.column.name')}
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
                label={t('board.column.actions_menu', { column: column.name })}
                trigger={({ ref, open, toggle }) => (
                    <Tooltip label={t('board.column.actions')} align="end">
                        <button
                            ref={ref}
                            type="button"
                            onClick={toggle}
                            aria-expanded={open}
                            aria-haspopup="true"
                            aria-label={t('board.column.actions_label', { column: column.name })}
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
                                {t('board.column.add_card')}
                            </MenuItem>
                        )}
                        {canConfigure && (
                            <>
                                <MoveItem
                                    column={column}
                                    position={index - 1}
                                    disabled={index === 0}
                                    label={t('board.column.move_left')}
                                    ariaLabel={t('board.column.move_left_label', { column: column.name })}
                                >
                                    <ArrowLeft aria-hidden="true" className="size-4 text-text-subtle" />
                                </MoveItem>
                                <MoveItem
                                    column={column}
                                    position={index + 1}
                                    disabled={isLast}
                                    label={t('board.column.move_right')}
                                    ariaLabel={t('board.column.move_right_label', { column: column.name })}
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
                            {t('board.column.collapse')}
                        </MenuItem>
                        {canConfigure && (
                            <>
                                <MenuSeparator />
                                <MenuItem
                                    onClick={() => {
                                        close();
                                        archiveColumn(column, index);
                                    }}
                                >
                                    <Archive aria-hidden="true" className="size-4 text-text-subtle" />
                                    {t('board.column.archive')}
                                </MenuItem>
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
                aria-label={t('board.column.rename', { column: column.name })}
                className="group/name -ml-1 flex min-w-0 cursor-text items-center gap-1.5 rounded-md px-1 py-1 text-left
                    max-sm:min-h-11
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
    const text = filtering ? t('board.column.count_filtered', { visible, total }) : `${visible}`;
    const noun = tc('board.column.cards_noun', filtering ? total : visible);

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
    ariaLabel: string;
    children: React.ReactNode;
}

function MoveItem({ column, position, disabled, label, ariaLabel, children }: MoveItemProps) {
    return (
        <Link
            href={`/columns/${column.id}/position`}
            method="put"
            data={{ position }}
            as="button"
            preserveScroll
            disabled={disabled}
            aria-label={ariaLabel}
            className={`${menuItemClasses} disabled:pointer-events-none disabled:opacity-40`}
        >
            {children}
            {label}
        </Link>
    );
}
