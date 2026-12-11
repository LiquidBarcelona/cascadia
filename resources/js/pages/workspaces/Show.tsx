import { Link } from '@inertiajs/react';
import { ArchiveRestore, ArrowLeft, ChevronRight, Lock, Plus, Star, Trash2, Users } from 'lucide-react';

import { buttonClasses } from '../../components/ui/Button';
import { iconButtonClasses } from '../../components/ui/IconButton';
import Tooltip from '../../components/ui/Tooltip';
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
            <Link
                href="/"
                className="inline-flex items-center gap-1 text-xs font-medium text-text-muted transition-colors
                    hover:text-text"
            >
                <ArrowLeft aria-hidden="true" className="size-3.5" />
                Espacios de trabajo
            </Link>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <h1 className="text-xl font-semibold tracking-tight">{workspace.name}</h1>
                <div className="flex items-center gap-1.5">
                    <Link href={`/workspaces/${workspace.id}/members`} className={buttonClasses({ size: 'sm' })}>
                        <Users aria-hidden="true" className="size-3.5" />
                        Miembros
                    </Link>
                    <Link
                        href={`/workspaces/${workspace.id}/boards/create`}
                        className={buttonClasses({ variant: 'primary', size: 'sm' })}
                    >
                        <Plus aria-hidden="true" className="size-3.5" />
                        Nuevo tablero
                    </Link>
                </div>
            </div>
            {workspace.description && (
                <p className="mt-2 max-w-2xl text-sm whitespace-pre-line text-text-muted">{workspace.description}</p>
            )}

            <h2 className="mt-7 text-sm font-semibold text-text-muted">Tableros</h2>
            {boards.length === 0 ? (
                <p className="mt-3 max-w-md text-sm text-text-muted">
                    Este espacio todavía no tiene tableros. Crea uno para cada proyecto.
                </p>
            ) : (
                <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {boards.map((board) => (
                        <li key={board.id} className="relative">
                            <Link
                                href={`/boards/${board.id}`}
                                className="flex h-full flex-col rounded-lg border border-border bg-surface-raised
                                    p-3 pr-11 transition-colors hover:border-border-strong hover:bg-surface-hover"
                            >
                                <h3 className="font-medium">{board.name}</h3>
                                <p className="mt-2 flex items-center gap-1 text-xs text-text-subtle">
                                    {board.visibility === 'private' && <Lock aria-hidden="true" className="size-3" />}
                                    {visibilityLabels[board.visibility]}
                                </p>
                            </Link>
                            <span className="absolute top-2.5 right-2.5">
                                <Tooltip label={board.favourite ? 'Quitar de favoritos' : 'Marcar como favorito'}>
                                    <Link
                                        href={`/boards/${board.id}/favourite`}
                                        method={board.favourite ? 'delete' : 'post'}
                                        as="button"
                                        preserveScroll
                                        aria-pressed={board.favourite}
                                        aria-label={`Favorito: ${board.name}`}
                                        className={iconButtonClasses({ size: 'sm' })}
                                    >
                                        <Star
                                            aria-hidden="true"
                                            className={`size-4 ${board.favourite ? 'text-favourite' : ''}`}
                                            fill={board.favourite ? 'currentColor' : 'none'}
                                        />
                                    </Link>
                                </Tooltip>
                            </span>
                        </li>
                    ))}
                </ul>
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
                                <Link
                                    href={`/boards/${board.id}/archive`}
                                    method="delete"
                                    as="button"
                                    aria-label={`Restaurar: ${board.name}`}
                                    className={buttonClasses({ size: 'sm' })}
                                >
                                    <ArchiveRestore aria-hidden="true" className="size-3.5" />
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
                                    className={buttonClasses({ variant: 'danger', size: 'sm' })}
                                >
                                    <Trash2 aria-hidden="true" className="size-3.5" />
                                    Eliminar
                                </Link>
                            )}
                        </span>
                    </li>
                ))}
            </ul>
        </details>
    );
}
