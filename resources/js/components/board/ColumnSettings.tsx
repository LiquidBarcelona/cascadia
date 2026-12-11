import { Form, Link } from '@inertiajs/react';
import { Archive, ArrowLeft, ArrowRight, MoreHorizontal, Pencil } from 'lucide-react';
import { useState } from 'react';

import type { Column } from '../../types';
import Button from '../ui/Button';
import { iconButtonClasses } from '../ui/IconButton';
import Menu, { MenuItem, menuItemClasses } from '../ui/Menu';
import Tooltip from '../ui/Tooltip';
import { compactInputClasses, errorClasses } from '../ui/form';

interface Props {
    column: Column;
    index: number;
    isLast: boolean;
    count: number;
}

export default function ColumnSettings({ column, index, isLast, count }: Props) {
    const [renaming, setRenaming] = useState(false);

    if (renaming) {
        return (
            <Form
                action={`/columns/${column.id}`}
                method="put"
                errorBag={`column-${column.id}`}
                options={{ preserveScroll: true }}
                onSuccess={() => setRenaming(false)}
                className="flex flex-col gap-2"
            >
                {({ errors, processing }) => (
                    <>
                        <input type="hidden" name="_form" value={`column-${column.id}`} />
                        <label htmlFor={`column-${column.id}-name`} className="sr-only">
                            Nombre de la columna
                        </label>
                        <input
                            id={`column-${column.id}-name`}
                            name="name"
                            defaultValue={column.name}
                            required
                            maxLength={255}
                            autoFocus
                            className={`${compactInputClasses} w-full`}
                        />
                        {errors.name && <p className={errorClasses}>{errors.name}</p>}
                        <div className="flex gap-2">
                            <Button type="submit" variant="primary" size="sm" loading={processing}>
                                Guardar
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setRenaming(false)}>
                                Cancelar
                            </Button>
                        </div>
                    </>
                )}
            </Form>
        );
    }

    return (
        <div className="flex items-center gap-1.5 px-1 py-0.5">
            <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{column.name}</h2>
            <span className="text-xs tabular-nums text-text-subtle">{count}</span>
            <Menu
                label={`Acciones de ${column.name}`}
                trigger={({ ref, open, toggle }) => (
                    <Tooltip label="Acciones de la columna">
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
                        <MenuItem
                            onClick={() => {
                                close();
                                setRenaming(true);
                            }}
                        >
                            <Pencil aria-hidden="true" className="size-4 text-text-subtle" />
                            Renombrar
                        </MenuItem>
                        <MoveItem
                            column={column}
                            position={index - 1}
                            disabled={index === 0}
                            label="Mover a la izquierda"
                        >
                            <ArrowLeft aria-hidden="true" className="size-4 text-text-subtle" />
                        </MoveItem>
                        <MoveItem column={column} position={index + 1} disabled={isLast} label="Mover a la derecha">
                            <ArrowRight aria-hidden="true" className="size-4 text-text-subtle" />
                        </MoveItem>
                        <Link
                            href={`/columns/${column.id}/archive`}
                            method="post"
                            as="button"
                            preserveScroll
                            className={menuItemClasses}
                        >
                            <Archive aria-hidden="true" className="size-4 text-text-subtle" />
                            Archivar
                        </Link>
                    </>
                )}
            </Menu>
        </div>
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
