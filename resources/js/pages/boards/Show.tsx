import { Link } from '@inertiajs/react';

import AppLayout from '../../layouts/AppLayout';
import type { Board, Workspace } from '../../types';

export default function Show({ board, workspace }: { board: Board; workspace: Workspace }) {
    return (
        <AppLayout>
            <Link
                href={`/workspaces/${workspace.id}`}
                className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
            >
                ← {workspace.name}
            </Link>
            <h1 className="mt-2 text-2xl font-semibold">{board.name}</h1>
            <p className="mt-6 text-zinc-600">Este tablero todavía no tiene columnas.</p>
        </AppLayout>
    );
}
