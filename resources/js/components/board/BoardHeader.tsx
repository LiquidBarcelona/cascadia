import { Form, Link } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    ChevronRight,
    History,
    Inbox,
    Lock,
    MoreHorizontal,
    Pencil,
    Settings,
    Star,
    Users,
} from 'lucide-react';
import { useRef, useState } from 'react';

import type { Board, User, Workspace } from '../../types';
import FollowButton from '../FollowButton';
import { AvatarStack } from '../ui/Avatar';
import Badge from '../ui/Badge';
import { buttonClasses } from '../ui/Button';
import { iconButtonClasses } from '../ui/IconButton';
import Menu, { MenuItem, MenuSeparator, menuItemClasses } from '../ui/Menu';
import Tooltip from '../ui/Tooltip';
import { compactInputClasses, errorClasses } from '../ui/form';

interface BoardHeaderProps {
    board: Board;
    workspace: Workspace;
    members: User[];
    favourite: boolean;
    following: boolean;
    canArchive: boolean;
    canConfigure: boolean;
    /** How many archived cards and columns the user may act on; the menu offers them only when there are some. */
    archivedCount: number;
    onOpenArchived: () => void;
}

export default function BoardHeader({
    board,
    workspace,
    members,
    favourite,
    following,
    canArchive,
    canConfigure,
    archivedCount,
    onOpenArchived,
}: BoardHeaderProps) {
    return (
        <div className="shrink-0">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                <nav aria-label="Ruta" className="flex min-w-0 items-center">
                    <Link
                        href={`/workspaces/${workspace.id}`}
                        className="max-w-40 truncate rounded-sm text-xs font-medium text-text-muted transition-colors
                            hover:text-text"
                    >
                        {workspace.name}
                    </Link>
                    <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-text-subtle" />
                </nav>

                <BoardName board={board} canRename={canConfigure} />

                {!board.archived_at && <FavouriteToggle board={board} favourite={favourite} />}

                <Badge>
                    {board.visibility === 'private' ? (
                        <Lock aria-hidden="true" className="size-3" />
                    ) : (
                        <Users aria-hidden="true" className="size-3" />
                    )}
                    {board.visibility === 'private' ? 'Privado' : 'Espacio'}
                </Badge>

                <div className="ml-auto flex items-center gap-1.5">
                    <Members board={board} members={members} canConfigure={canConfigure} />
                    <FollowButton
                        href={`/boards/${board.id}/follow`}
                        following={following}
                        noun="tablero"
                        subject="este tablero"
                        iconOnly
                        align="end"
                    />
                    <Menu
                        label={`Acciones de ${board.name}`}
                        trigger={({ ref, open, toggle }) => (
                            <Tooltip label="Más acciones" align="end">
                                <button
                                    ref={ref}
                                    type="button"
                                    onClick={toggle}
                                    aria-expanded={open}
                                    aria-haspopup="true"
                                    aria-label="Más acciones del tablero"
                                    className={iconButtonClasses({ variant: 'secondary' })}
                                >
                                    <MoreHorizontal aria-hidden="true" className="size-4" />
                                </button>
                            </Tooltip>
                        )}
                    >
                        {({ close }) => (
                            <>
                                <Link href={`/boards/${board.id}/activity`} className={menuItemClasses}>
                                    <History aria-hidden="true" className="size-4 text-text-subtle" />
                                    Actividad
                                </Link>
                                {canConfigure && (
                                    <Link href={`/boards/${board.id}/edit`} className={menuItemClasses}>
                                        <Settings aria-hidden="true" className="size-4 text-text-subtle" />
                                        Configuración
                                    </Link>
                                )}
                                {archivedCount > 0 && (
                                    <MenuItem
                                        onClick={() => {
                                            close();
                                            onOpenArchived();
                                        }}
                                    >
                                        <Inbox aria-hidden="true" className="size-4 text-text-subtle" />
                                        Archivados ({archivedCount})
                                    </MenuItem>
                                )}
                                {canArchive && !board.archived_at && (
                                    <>
                                        <MenuSeparator />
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
                                    </>
                                )}
                            </>
                        )}
                    </Menu>
                </div>
            </div>

            {board.archived_at && (
                <p
                    className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-warning-border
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
        </div>
    );
}

const nameClasses = 'truncate text-lg font-semibold tracking-tight';

/** Board admins rename in place: a click opens the field, Enter saves, Escape (or leaving it untouched) cancels. */
function BoardName({ board, canRename }: { board: Board; canRename: boolean }) {
    const [editing, setEditing] = useState(false);
    const settled = useRef(false);

    if (!canRename) {
        return <h1 className={`min-w-0 ${nameClasses}`}>{board.name}</h1>;
    }

    if (!editing) {
        return (
            <Tooltip label="Cambiar el nombre" className="min-w-0">
                <h1 className="flex min-w-0">
                    <button
                        type="button"
                        onClick={() => {
                            settled.current = false;
                            setEditing(true);
                        }}
                        className="group/name flex min-w-0 cursor-text items-center gap-1.5 rounded-md px-1 text-left
                            transition-colors hover:bg-surface-hover"
                    >
                        <span className={nameClasses}>{board.name}</span>
                        <Pencil
                            aria-hidden="true"
                            className="size-3.5 shrink-0 text-text-subtle opacity-0 transition-opacity
                                group-hover/name:opacity-100"
                        />
                    </button>
                </h1>
            </Tooltip>
        );
    }

    return (
        <Form
            action={`/boards/${board.id}/name`}
            method="put"
            errorBag="board-name"
            options={{ preserveScroll: true }}
            onSubmit={() => {
                settled.current = true;
            }}
            onSuccess={() => setEditing(false)}
            onError={() => {
                settled.current = false;
            }}
            className="flex min-w-0 flex-col"
        >
            {({ errors }) => (
                <>
                    <input type="hidden" name="_form" value="board-name" />
                    <label htmlFor="board-name" className="sr-only">
                        Nombre del tablero
                    </label>
                    <input
                        id="board-name"
                        name="name"
                        defaultValue={board.name}
                        required
                        maxLength={255}
                        autoFocus
                        onFocus={(event) => event.currentTarget.select()}
                        onKeyDown={(event) => {
                            if (event.key === 'Escape') {
                                event.preventDefault();
                                settled.current = true;
                                setEditing(false);
                            }
                        }}
                        onBlur={(event) => {
                            if (settled.current) {
                                return;
                            }
                            if (event.currentTarget.value.trim() === board.name) {
                                setEditing(false);
                            } else {
                                event.currentTarget.form?.requestSubmit();
                            }
                        }}
                        className={`${compactInputClasses} w-64 max-w-full font-semibold`}
                    />
                    {errors.name && <p className={errorClasses}>{errors.name}</p>}
                </>
            )}
        </Form>
    );
}

function FavouriteToggle({ board, favourite }: { board: Board; favourite: boolean }) {
    const label = favourite ? 'Quitar de favoritos' : 'Marcar como favorito';

    return (
        <Tooltip label={label}>
            <Link
                href={`/boards/${board.id}/favourite`}
                method={favourite ? 'delete' : 'post'}
                as="button"
                preserveScroll
                aria-pressed={favourite}
                aria-label="Favorito"
                className={iconButtonClasses({ size: 'sm' })}
            >
                <Star
                    aria-hidden="true"
                    className={`size-4 ${favourite ? 'text-favourite' : ''}`}
                    fill={favourite ? 'currentColor' : 'none'}
                />
            </Link>
        </Tooltip>
    );
}

function Members({ board, members, canConfigure }: { board: Board; members: User[]; canConfigure: boolean }) {
    if (members.length === 0) {
        return null;
    }

    const label = `Miembros del tablero (${members.length})`;
    const stack = <AvatarStack users={members} max={4} description={() => ''} />;

    if (!canConfigure) {
        return (
            <span role="img" aria-label={`Miembros del tablero: ${members.map((member) => member.name).join(', ')}`}>
                {stack}
            </span>
        );
    }

    return (
        <Tooltip label={label} align="end">
            <Link
                href={`/boards/${board.id}/edit`}
                aria-label={`${label}: configurar`}
                className="flex rounded-full p-0.5 transition-colors hover:bg-surface-hover"
            >
                {stack}
            </Link>
        </Tooltip>
    );
}
