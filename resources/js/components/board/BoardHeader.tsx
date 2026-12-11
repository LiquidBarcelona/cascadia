import { Link } from '@inertiajs/react';
import { Archive, ArchiveRestore, ArrowLeft, History, MoreHorizontal, Settings } from 'lucide-react';

import type { Board, Workspace } from '../../types';
import FollowButton from '../FollowButton';
import { buttonClasses } from '../ui/Button';
import { iconButtonClasses } from '../ui/IconButton';
import Menu, { menuItemClasses } from '../ui/Menu';
import Tooltip from '../ui/Tooltip';

interface BoardHeaderProps {
    board: Board;
    workspace: Workspace;
    following: boolean;
    canArchive: boolean;
    canConfigure: boolean;
}

export default function BoardHeader({ board, workspace, following, canArchive, canConfigure }: BoardHeaderProps) {
    const hasMenu = canConfigure || (canArchive && !board.archived_at);

    return (
        <>
            <Link
                href={`/workspaces/${workspace.id}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-text-muted transition-colors
                    hover:text-text"
            >
                <ArrowLeft aria-hidden="true" className="size-3.5" />
                {workspace.name}
            </Link>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <h1 className="text-xl font-semibold tracking-tight">{board.name}</h1>
                <div className="flex flex-wrap items-center gap-1.5">
                    <FollowButton
                        href={`/boards/${board.id}/follow`}
                        following={following}
                        noun="tablero"
                        subject="este tablero"
                    />
                    <Tooltip label="Historial del tablero">
                        <Link
                            href={`/boards/${board.id}/activity`}
                            className={buttonClasses({ size: 'sm' })}
                            aria-label="Actividad del tablero"
                        >
                            <History aria-hidden="true" className="size-3.5" />
                            Actividad
                        </Link>
                    </Tooltip>
                    {hasMenu && (
                        <Menu
                            label={`Acciones de ${board.name}`}
                            trigger={({ ref, open, toggle }) => (
                                <Tooltip label="Más acciones">
                                    <button
                                        ref={ref}
                                        type="button"
                                        onClick={toggle}
                                        aria-expanded={open}
                                        aria-haspopup="true"
                                        aria-label="Más acciones del tablero"
                                        className={iconButtonClasses({ variant: 'secondary', size: 'sm' })}
                                    >
                                        <MoreHorizontal aria-hidden="true" className="size-4" />
                                    </button>
                                </Tooltip>
                            )}
                        >
                            {() => (
                                <>
                                    {canConfigure && (
                                        <Link href={`/boards/${board.id}/edit`} className={menuItemClasses}>
                                            <Settings aria-hidden="true" className="size-4 text-text-subtle" />
                                            Configuración
                                        </Link>
                                    )}
                                    {canArchive && !board.archived_at && (
                                        <Link
                                            href={`/boards/${board.id}/archive`}
                                            method="post"
                                            as="button"
                                            onBefore={() =>
                                                confirm(`¿Archivar el tablero «${board.name}»? Podrás restaurarlo.`)
                                            }
                                            className={menuItemClasses}
                                        >
                                            <Archive aria-hidden="true" className="size-4 text-text-subtle" />
                                            Archivar tablero
                                        </Link>
                                    )}
                                </>
                            )}
                        </Menu>
                    )}
                </div>
            </div>
            {board.archived_at && (
                <p
                    className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-warning-border
                        bg-warning-soft px-3 py-2 text-sm text-warning-text"
                >
                    <Archive aria-hidden="true" className="size-4 shrink-0" />
                    Este tablero está archivado.
                    {canArchive && (
                        <Link
                            href={`/boards/${board.id}/archive`}
                            method="delete"
                            as="button"
                            className={buttonClasses({ size: 'sm', className: 'ml-auto' })}
                        >
                            <ArchiveRestore aria-hidden="true" className="size-3.5" />
                            Restaurar tablero
                        </Link>
                    )}
                </p>
            )}
        </>
    );
}
