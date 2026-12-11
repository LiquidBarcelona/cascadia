import { Form, Link } from '@inertiajs/react';
import { useState } from 'react';

import type { Column } from '../../types';

export default function ColumnSettings({ column, index, isLast }: { column: Column; index: number; isLast: boolean }) {
    const [renaming, setRenaming] = useState(false);

    return (
        <>
            {renaming ? (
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
                                className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm"
                            />
                            {errors.name && <p className="text-sm text-red-600">{errors.name}</p>}
                            <div className="flex gap-2">
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="rounded-md bg-zinc-900 px-3 py-1 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                                >
                                    Guardar
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setRenaming(false)}
                                    className="px-2 py-1 text-sm text-zinc-600 hover:text-zinc-900"
                                >
                                    Cancelar
                                </button>
                            </div>
                        </>
                    )}
                </Form>
            ) : (
                <h2 className="font-semibold">{column.name}</h2>
            )}

            <div className="mt-2 flex flex-wrap items-center gap-1 text-sm">
                <MoveButton column={column} position={index - 1} disabled={index === 0} label="Mover a la izquierda">
                    ←
                </MoveButton>
                <MoveButton column={column} position={index + 1} disabled={isLast} label="Mover a la derecha">
                    →
                </MoveButton>
                {!renaming && (
                    <button
                        type="button"
                        onClick={() => setRenaming(true)}
                        className="rounded px-2 py-1 font-medium text-zinc-700 hover:bg-zinc-200"
                    >
                        Renombrar
                    </button>
                )}
                <Link
                    href={`/columns/${column.id}/archive`}
                    method="post"
                    as="button"
                    preserveScroll
                    className="rounded px-2 py-1 font-medium text-zinc-700 hover:bg-zinc-200"
                >
                    Archivar
                </Link>
            </div>
        </>
    );
}

interface MoveButtonProps {
    column: Column;
    position: number;
    disabled: boolean;
    label: string;
    children: string;
}

function MoveButton({ column, position, disabled, label, children }: MoveButtonProps) {
    return (
        <Link
            href={`/columns/${column.id}/position`}
            method="put"
            data={{ position }}
            as="button"
            preserveScroll
            disabled={disabled}
            aria-label={`${label}: ${column.name}`}
            className="rounded px-2 py-1 font-medium text-zinc-700 hover:bg-zinc-200 disabled:opacity-30 disabled:hover:bg-transparent"
        >
            {children}
        </Link>
    );
}
