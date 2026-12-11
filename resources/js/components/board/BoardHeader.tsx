import { Link } from '@inertiajs/react';

import type { Board, Workspace } from '../../types';
import FollowButton from '../FollowButton';

interface BoardHeaderProps {
    board: Board;
    workspace: Workspace;
    following: boolean;
    canArchive: boolean;
    canConfigure: boolean;
}

export default function BoardHeader({ board, workspace, following, canArchive, canConfigure }: BoardHeaderProps) {
    return (
        <>
            <Link
                href={`/workspaces/${workspace.id}`}
                className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
            >
                ← {workspace.name}
            </Link>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-2xl font-semibold">{board.name}</h1>
                <div className="flex flex-wrap items-center gap-2">
                    <FollowButton
                        href={`/boards/${board.id}/follow`}
                        following={following}
                        noun="tablero"
                        subject="este tablero"
                    />
                    <Link
                        href={`/boards/${board.id}/activity`}
                        className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100"
                    >
                        Actividad
                    </Link>
                    {canArchive && !board.archived_at && (
                        <Link
                            href={`/boards/${board.id}/archive`}
                            method="post"
                            as="button"
                            onBefore={() => confirm(`¿Archivar el tablero «${board.name}»? Podrás restaurarlo.`)}
                            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100"
                        >
                            Archivar tablero
                        </Link>
                    )}
                    {canConfigure && (
                        <Link
                            href={`/boards/${board.id}/edit`}
                            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100"
                        >
                            Configuración
                        </Link>
                    )}
                </div>
            </div>
            {board.archived_at && (
                <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                    Este tablero está archivado.
                    {canArchive && (
                        <Link
                            href={`/boards/${board.id}/archive`}
                            method="delete"
                            as="button"
                            className="font-medium underline hover:no-underline"
                        >
                            Restaurar tablero
                        </Link>
                    )}
                </p>
            )}
        </>
    );
}
