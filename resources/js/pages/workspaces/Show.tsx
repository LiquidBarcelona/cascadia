import { Link } from '@inertiajs/react';

import AppLayout from '../../layouts/AppLayout';
import type { Board, Workspace } from '../../types';

const visibilityLabels = { private: 'Privado', workspace: 'Del espacio' };

export default function Show({ workspace, boards }: { workspace: Workspace; boards: Board[] }) {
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
                        <li key={board.id}>
                            <Link
                                href={`/boards/${board.id}`}
                                className="block h-full rounded-lg border border-zinc-200 bg-white p-4 hover:border-zinc-400"
                            >
                                <h3 className="font-medium">{board.name}</h3>
                                <p className="mt-3 text-sm text-zinc-600">{visibilityLabels[board.visibility]}</p>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </AppLayout>
    );
}
