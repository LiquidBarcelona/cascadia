import { Link, usePage } from '@inertiajs/react';

import AppLayout from '../../layouts/AppLayout';
import type { Board, Workspace } from '../../types';

const visibilityLabels = { private: 'Privado', workspace: 'Del espacio' };

interface FavouritableBoard extends Board {
    favourite: boolean;
}

interface ArchivedBoard extends Board {
    can_restore: boolean;
    can_delete: boolean;
}

export default function Show({
    workspace,
    boards,
    archived_boards,
}: {
    workspace: Workspace;
    boards: FavouritableBoard[];
    archived_boards: ArchivedBoard[];
}) {
    return (
        <AppLayout>
            <Link href="/" className="text-sm font-medium text-zinc-600 hover:text-zinc-900">
                ← Espacios de trabajo
            </Link>
            <div className="mt-2 flex items-center justify-between gap-4">
                <h1 className="text-2xl font-semibold">{workspace.name}</h1>
                <div className="flex items-center gap-4">
                    <Link
                        href={`/workspaces/${workspace.id}/members`}
                        className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
                    >
                        Miembros
                    </Link>
                    <Link
                        href={`/workspaces/${workspace.id}/boards/create`}
                        className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
                    >
                        Nuevo tablero
                    </Link>
                </div>
            </div>
            {workspace.description && <p className="mt-2 whitespace-pre-line text-zinc-600">{workspace.description}</p>}

            <h2 className="mt-8 text-lg font-semibold">Tableros</h2>
            {boards.length === 0 ? (
                <p className="mt-2 text-zinc-600">
                    Este espacio todavía no tiene tableros. Crea uno para cada proyecto.
                </p>
            ) : (
                <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {boards.map((board) => (
                        <li key={board.id} className="relative">
                            <Link
                                href={`/boards/${board.id}`}
                                className="block h-full rounded-lg border border-zinc-200 bg-white p-4 pr-12 hover:border-zinc-400"
                            >
                                <h3 className="font-medium">{board.name}</h3>
                                <p className="mt-3 text-sm text-zinc-600">{visibilityLabels[board.visibility]}</p>
                            </Link>
                            <Link
                                href={`/boards/${board.id}/favourite`}
                                method={board.favourite ? 'delete' : 'post'}
                                as="button"
                                preserveScroll
                                aria-pressed={board.favourite}
                                aria-label={`Favorito: ${board.name}`}
                                className={`absolute right-3 top-3 rounded p-1 text-xl leading-none ${
                                    board.favourite ? 'text-amber-500' : 'text-zinc-400 hover:text-zinc-700'
                                }`}
                            >
                                {board.favourite ? '★' : '☆'}
                            </Link>
                        </li>
                    ))}
                </ul>
            )}

            {archived_boards.length > 0 && <ArchivedBoards boards={archived_boards} />}
        </AppLayout>
    );
}

function ArchivedBoards({ boards }: { boards: ArchivedBoard[] }) {
    const { errors } = usePage().props;

    return (
        <section className="mt-10">
            <h2 className="text-lg font-semibold">Tableros archivados</h2>
            {errors.board && <p className="mt-2 text-sm text-red-600">{errors.board}</p>}
            <ul className="mt-4 max-w-xl divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
                {boards.map((board) => (
                    <li
                        key={board.id}
                        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2"
                    >
                        <Link href={`/boards/${board.id}`} className="hover:underline">
                            {board.name}
                        </Link>
                        <span className="flex gap-3 text-sm font-medium">
                            {board.can_restore && (
                                <Link
                                    href={`/boards/${board.id}/archive`}
                                    method="delete"
                                    as="button"
                                    aria-label={`Restaurar: ${board.name}`}
                                    className="text-zinc-700 hover:text-zinc-900"
                                >
                                    Restaurar
                                </Link>
                            )}
                            {board.can_delete && (
                                <Link
                                    href={`/boards/${board.id}`}
                                    method="delete"
                                    as="button"
                                    preserveScroll
                                    onBefore={() =>
                                        confirm(
                                            `¿Eliminar «${board.name}» para siempre, con todas sus columnas y tarjetas? No se puede deshacer.`,
                                        )
                                    }
                                    aria-label={`Eliminar definitivamente: ${board.name}`}
                                    className="text-red-700 hover:text-red-900"
                                >
                                    Eliminar
                                </Link>
                            )}
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    );
}
