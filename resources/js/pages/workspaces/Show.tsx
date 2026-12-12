import { Link } from '@inertiajs/react';
import { ArchiveRestore, ArrowLeft, ChevronRight, Trash2, Users } from 'lucide-react';

import BoardTile, { BoardGrid, NewBoardTile, type TileBoard } from '../../components/BoardTile';
import { AvatarStack } from '../../components/ui/Avatar';
import Button from '../../components/ui/Button';
import ActionButton from '../../components/ui/ActionButton';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import AppLayout from '../../layouts/AppLayout';
import type { Board, User, Workspace } from '../../types';

interface ArchivedBoard extends Board {
    can_restore: boolean;
    can_delete: boolean;
}

export default function Show({
    workspace,
    boards,
    archived_boards,
    members,
}: {
    workspace: Workspace;
    boards: TileBoard[];
    archived_boards: ArchivedBoard[];
    members: User[];
}) {
    const membersLabel = members.length === 1 ? '1 miembro' : `${members.length} miembros`;

    return (
        <AppLayout>
            <Link
                href="/"
                className="inline-flex items-center gap-1 text-xs font-medium text-text-muted transition-colors
                    hover:text-text"
            >
                <ArrowLeft aria-hidden="true" className="size-3.5" />
                Inicio
            </Link>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <h1 className="text-xl font-semibold tracking-tight">{workspace.name}</h1>
                <Link
                    href={`/workspaces/${workspace.id}/members`}
                    aria-label={`Miembros: ${membersLabel}`}
                    className="flex min-h-9 items-center gap-2 rounded-md px-1.5 text-sm text-text-muted
                        transition-colors hover:bg-surface-hover hover:text-text max-sm:min-h-11"
                >
                    <AvatarStack users={members} max={5} description={() => ''} />
                    <Users aria-hidden="true" className="size-4" />
                    <span aria-hidden="true">{membersLabel}</span>
                </Link>
            </div>
            {workspace.description && (
                <p className="mt-2 max-w-2xl text-sm whitespace-pre-line text-text-muted">{workspace.description}</p>
            )}

            <h2 className="mt-7 mb-3 text-sm font-semibold text-text-muted">Tableros</h2>
            <BoardGrid>
                {boards.map((board) => (
                    <BoardTile key={board.id} board={board} />
                ))}
                <NewBoardTile workspaceId={workspace.id} />
            </BoardGrid>
            {boards.length === 0 && (
                <p className="mt-3 max-w-md text-sm text-text-muted">
                    Este espacio todavía no tiene tableros. Crea uno para cada proyecto.
                </p>
            )}

            {archived_boards.length > 0 && <ArchivedBoards boards={archived_boards} />}
        </AppLayout>
    );
}

function ArchivedBoards({ boards }: { boards: ArchivedBoard[] }) {
    return (
        <details className="group mt-8">
            <summary
                className="flex w-fit cursor-pointer list-none items-center gap-1 rounded-md px-1 py-1 text-sm
                    font-semibold text-text-muted transition-colors hover:text-text"
            >
                <ChevronRight aria-hidden="true" className="size-3.5 transition-transform group-open:rotate-90" />
                Tableros archivados ({boards.length})
            </summary>
            <ul className="mt-2 max-w-xl divide-y divide-border rounded-lg border border-border bg-surface-raised">
                {boards.map((board) => (
                    <li
                        key={board.id}
                        className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2"
                    >
                        <Link href={`/boards/${board.id}`} className="text-sm hover:text-accent-text hover:underline">
                            {board.name}
                        </Link>
                        <span className="flex gap-1.5">
                            {board.can_restore && (
                                <ActionButton
                                    href={`/boards/${board.id}/archive`}
                                    method="delete"
                                    failure={`No se ha restaurado el tablero ${board.name}`}
                                    size="sm"
                                    aria-label={`Restaurar: ${board.name}`}
                                >
                                    <ArchiveRestore aria-hidden="true" className="size-3.5" />
                                    Restaurar
                                </ActionButton>
                            )}
                            {board.can_delete && (
                                <ConfirmDialog
                                    title="¿Eliminar el tablero para siempre?"
                                    message={`«${board.name}» se eliminará con todas sus columnas y tarjetas. No se puede deshacer.`}
                                    confirmLabel="Eliminar"
                                    href={`/boards/${board.id}`}
                                    failure={`No se ha eliminado el tablero «${board.name}»`}
                                    trigger={(open) => (
                                        <Button
                                            variant="danger"
                                            size="sm"
                                            onClick={open}
                                            aria-label={`Eliminar definitivamente: ${board.name}`}
                                        >
                                            <Trash2 aria-hidden="true" className="size-3.5" />
                                            Eliminar
                                        </Button>
                                    )}
                                />
                            )}
                        </span>
                    </li>
                ))}
            </ul>
        </details>
    );
}
