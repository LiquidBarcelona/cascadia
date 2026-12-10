import { Link } from '@inertiajs/react';

import AppLayout from '../../layouts/AppLayout';
import type { Board, Workspace } from '../../types';

interface Props {
    board: Board;
    workspace: Workspace;
    can_configure: boolean;
}

export default function Show({ board, workspace, can_configure }: Props) {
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
            <p className="mt-6 text-zinc-600">Este tablero todavía no tiene columnas.</p>
        </AppLayout>
    );
}
