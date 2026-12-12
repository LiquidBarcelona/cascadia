import { Link } from '@inertiajs/react';
import { Lock, Plus } from 'lucide-react';
import type { ReactNode } from 'react';

import type { Board, Workspace } from '../types';
import FavouriteButton from './FavouriteButton';
import { backgroundOf } from './board/backgrounds';

const visibilityLabels = { private: 'Privado', workspace: 'Del espacio' };

/** A board as every tile grid gets it: with the current user's star and, across workspaces, its workspace. */
export interface TileBoard extends Board {
    favourite: boolean;
    workspace?: Workspace;
}

/** The board's colour on top, its name below; the star shows on hover, focus, or once starred. */
export default function BoardTile({ board, showWorkspace = false }: { board: TileBoard; showWorkspace?: boolean }) {
    return (
        <li className="group/board relative">
            <Link
                href={`/boards/${board.id}`}
                className="flex h-full flex-col overflow-hidden rounded-lg border border-border bg-surface-raised
                    shadow-xs transition-[border-color,box-shadow] hover:border-border-strong hover:shadow-md"
            >
                <span
                    aria-hidden="true"
                    // A board with no colour reads as a missing image when its band is the page's own
                    // surface, so it takes the sunken one: a deliberate blank instead of a hole.
                    style={board.background === 'neutral' ? undefined : { background: backgroundOf(board.background) }}
                    className={`h-16 shrink-0 border-b border-border sm:h-20
                        ${board.background === 'neutral' ? 'bg-surface-sunken' : ''}`}
                />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 px-3 py-2">
                    <span className="truncate text-sm font-medium">{board.name}</span>
                    <span className="flex min-w-0 items-center gap-1 text-xs text-text-subtle">
                        {board.visibility === 'private' && <Lock aria-hidden="true" className="size-3 shrink-0" />}
                        <span className="truncate">
                            {showWorkspace && board.workspace
                                ? board.workspace.name
                                : visibilityLabels[board.visibility]}
                        </span>
                        {showWorkspace && board.visibility === 'private' && <span className="sr-only">(privado)</span>}
                    </span>
                </span>
            </Link>
            <span
                className={`absolute top-1.5 right-1.5 rounded-md bg-surface-raised/95 shadow-xs transition-opacity
                    ${board.favourite ? '' : 'sm:opacity-0 sm:group-hover/board:opacity-100 sm:focus-within:opacity-100'}`}
            >
                <FavouriteButton board={board} favourite={board.favourite} label={`Favorito: ${board.name}`} />
            </span>
        </li>
    );
}

/** The tile that starts a new board in a workspace, last in its grid. */
export function NewBoardTile({ workspaceId }: { workspaceId: number }) {
    return (
        <li>
            <Link
                href={`/workspaces/${workspaceId}/boards/create`}
                className="flex h-full min-h-28 flex-col items-center justify-center gap-1 rounded-lg border
                    border-dashed border-border-strong text-sm font-medium text-text-muted transition-colors
                    hover:border-accent hover:bg-surface-hover hover:text-accent-text sm:min-h-32"
            >
                <Plus aria-hidden="true" className="size-4" />
                Nuevo tablero
            </Link>
        </li>
    );
}

export function BoardGrid({ children }: { children: ReactNode }) {
    return <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{children}</ul>;
}
