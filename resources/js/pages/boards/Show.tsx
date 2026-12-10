import { Form, Link } from '@inertiajs/react';
import { useState } from 'react';

import AppLayout from '../../layouts/AppLayout';
import type { Board, Column, Workspace } from '../../types';

interface Props {
    board: Board;
    workspace: Workspace;
    can_configure: boolean;
    columns: Column[];
    archived_columns: Column[];
}

export default function Show({ board, workspace, can_configure, columns, archived_columns }: Props) {
    return (
        <AppLayout>
            <Link
                href={`/workspaces/${workspace.id}`}
                className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
            >
                ← {workspace.name}
            </Link>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-2xl font-semibold">{board.name}</h1>
                {can_configure && (
                    <Link
                        href={`/boards/${board.id}/edit`}
                        className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100"
                    >
                        Configuración
                    </Link>
                )}
            </div>

            {columns.length === 0 && !can_configure && (
                <p className="mt-6 text-zinc-600">Este tablero todavía no tiene columnas.</p>
            )}

            <ol className="mt-6 flex snap-x gap-4 overflow-x-auto pb-4" aria-label="Columnas">
                {columns.map((column, index) => (
                    <li
                        key={column.id}
                        className="flex w-72 shrink-0 snap-start flex-col rounded-lg border border-zinc-200 bg-zinc-100 p-3"
                    >
                        {can_configure ? (
                            <ColumnSettings column={column} index={index} isLast={index === columns.length - 1} />
                        ) : (
                            <h2 className="font-semibold">{column.name}</h2>
                        )}
                    </li>
                ))}
                {can_configure && (
                    <li className="w-72 shrink-0 snap-start">
                        <NewColumnForm board={board} />
                    </li>
                )}
            </ol>

            {can_configure && archived_columns.length > 0 && (
                <details className="mt-6">
                    <summary className="cursor-pointer text-sm font-medium text-zinc-600 hover:text-zinc-900">
                        Columnas archivadas ({archived_columns.length})
                    </summary>
                    <ul className="mt-3 max-w-md divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
                        {archived_columns.map((column) => (
                            <li key={column.id} className="flex items-center justify-between gap-4 px-4 py-2">
                                <span>{column.name}</span>
                                <Link
                                    href={`/columns/${column.id}/archive`}
                                    method="delete"
                                    as="button"
                                    preserveScroll
                                    className="text-sm font-medium text-zinc-700 hover:text-zinc-900"
                                >
                                    Restaurar
                                </Link>
                            </li>
                        ))}
                    </ul>
                </details>
            )}
        </AppLayout>
    );
}

function ColumnSettings({ column, index, isLast }: { column: Column; index: number; isLast: boolean }) {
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

function NewColumnForm({ board }: { board: Board }) {
    return (
        <Form
            action={`/boards/${board.id}/columns`}
            method="post"
            errorBag="new-column"
            options={{ preserveScroll: true }}
            resetOnSuccess
            className="flex flex-col gap-2 rounded-lg border border-dashed border-zinc-300 p-3"
        >
            {({ errors, processing }) => (
                <>
                    <input type="hidden" name="_form" value="new-column" />
                    <label htmlFor="new-column-name" className="text-sm font-medium">
                        Nueva columna
                    </label>
                    <input
                        id="new-column-name"
                        name="name"
                        required
                        maxLength={255}
                        placeholder="Nombre de la columna"
                        className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm"
                    />
                    {errors.name && <p className="text-sm text-red-600">{errors.name}</p>}
                    <button
                        type="submit"
                        disabled={processing}
                        className="self-start rounded-md bg-zinc-900 px-3 py-1 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                    >
                        Añadir columna
                    </button>
                </>
            )}
        </Form>
    );
}
