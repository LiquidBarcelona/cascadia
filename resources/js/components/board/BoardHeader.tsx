import { Link } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    ChevronRight,
    History,
    Inbox,
    Keyboard,
    Lock,
    MoreHorizontal,
    Palette,
    Pencil,
    Settings,
    Users,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';

import type { Board, User, Workspace } from '../../types';
import FavouriteButton from '../FavouriteButton';
import { t } from '../i18n';
import FollowButton from '../FollowButton';
import InlineNameForm from '../InlineNameForm';
import ActionButton from '../ui/ActionButton';
import { AvatarStack } from '../ui/Avatar';
import Badge from '../ui/Badge';
import { iconButtonClasses } from '../ui/IconButton';
import Menu, { MenuItem, MenuSeparator, menuItemClasses } from '../ui/Menu';
import Tooltip from '../ui/Tooltip';
import { archiveBoard } from './archiveBoard';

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
    onOpenShortcuts: () => void;
    onChangeBackground: () => void;
    /** Search and filters, placed first among the header actions. */
    tools?: ReactNode;
    /** Who is looking at the board right now, beside its members. */
    viewers?: ReactNode;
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
    onOpenShortcuts,
    onChangeBackground,
    tools,
    viewers,
}: BoardHeaderProps) {
    return (
        <div className="shrink-0">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                <nav aria-label={t('board.header.breadcrumb')} className="flex min-w-0 items-center">
                    <Link
                        href={`/workspaces/${workspace.id}`}
                        className="flex max-w-40 items-center truncate rounded-sm text-xs font-medium text-text-muted transition-colors
                            max-sm:min-h-11
                            hover:text-text"
                    >
                        {workspace.name}
                    </Link>
                    <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-text-subtle" />
                </nav>

                <BoardName board={board} canRename={canConfigure} />

                {!board.archived_at && <FavouriteButton board={board} favourite={favourite} />}

                <Badge>
                    {board.visibility === 'private' ? (
                        <Lock aria-hidden="true" className="size-3" />
                    ) : (
                        <Users aria-hidden="true" className="size-3" />
                    )}
                    {board.visibility === 'private' ? t('board.header.private') : t('board.header.workspace')}
                </Badge>

                <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5">
                    {tools}
                    {viewers}
                    <Members board={board} members={members} canConfigure={canConfigure} />
                    <FollowButton
                        href={`/boards/${board.id}/follow`}
                        following={following}
                        noun={t('board.header.follow_noun')}
                        subject={t('board.header.follow_subject')}
                        iconOnly
                        align="end"
                    />
                    <Menu
                        label={t('board.header.actions_menu', { board: board.name })}
                        sheet
                        trigger={({ ref, open, toggle }) => (
                            <Tooltip label={t('board.header.more')} align="end">
                                <button
                                    ref={ref}
                                    type="button"
                                    onClick={toggle}
                                    aria-expanded={open}
                                    aria-haspopup="true"
                                    aria-label={t('board.header.more_label')}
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
                                    {t('board.header.activity')}
                                </Link>
                                {canConfigure && (
                                    <MenuItem
                                        onClick={() => {
                                            close();
                                            onChangeBackground();
                                        }}
                                    >
                                        <Palette aria-hidden="true" className="size-4 text-text-subtle" />
                                        {t('board.background.title')}
                                    </MenuItem>
                                )}
                                {canConfigure && (
                                    <Link href={`/boards/${board.id}/edit`} className={menuItemClasses}>
                                        <Settings aria-hidden="true" className="size-4 text-text-subtle" />
                                        {t('board.header.settings')}
                                    </Link>
                                )}
                                <MenuItem
                                    onClick={() => {
                                        close();
                                        onOpenShortcuts();
                                    }}
                                >
                                    <Keyboard aria-hidden="true" className="size-4 text-text-subtle" />
                                    {t('board.header.shortcuts')}
                                </MenuItem>
                                {archivedCount > 0 && (
                                    <MenuItem
                                        onClick={() => {
                                            close();
                                            onOpenArchived();
                                        }}
                                    >
                                        <Inbox aria-hidden="true" className="size-4 text-text-subtle" />
                                        {t('board.header.archived', { count: archivedCount })}
                                    </MenuItem>
                                )}
                                {canArchive && !board.archived_at && (
                                    <>
                                        <MenuSeparator />
                                        <MenuItem
                                            onClick={() => {
                                                close();
                                                archiveBoard(board);
                                            }}
                                        >
                                            <Archive aria-hidden="true" className="size-4 text-text-subtle" />
                                            {t('board.header.archive')}
                                        </MenuItem>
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
                    {t('board.header.archived_notice')}
                    {canArchive && (
                        <ActionButton
                            href={`/boards/${board.id}/archive`}
                            method="delete"
                            failure={t('board.archive.board_not_restored', { board: board.name })}
                            size="sm"
                            className="ml-auto"
                        >
                            <ArchiveRestore aria-hidden="true" className="size-3.5" />
                            {t('board.header.restore')}
                        </ActionButton>
                    )}
                </p>
            )}
        </div>
    );
}

const nameClasses = 'truncate text-lg font-semibold tracking-tight';

/** Board admins rename in place: a click on the name opens the field. */
function BoardName({ board, canRename }: { board: Board; canRename: boolean }) {
    const [editing, setEditing] = useState(false);

    if (!canRename) {
        return <h1 className={`min-w-0 ${nameClasses}`}>{board.name}</h1>;
    }

    if (!editing) {
        return (
            <Tooltip label={t('board.header.rename')} className="min-w-0">
                <h1 className="flex min-w-0">
                    <button
                        type="button"
                        onClick={() => setEditing(true)}
                        className="group/name flex min-w-0 cursor-text items-center gap-1.5 rounded-md px-1 text-left max-sm:min-h-11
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
        <InlineNameForm
            action={`/boards/${board.id}/name`}
            errorBag="board-name"
            id="board-name"
            label={t('board.header.name')}
            name={board.name}
            inputClassName="w-64 max-w-full font-semibold"
            onDone={() => setEditing(false)}
        />
    );
}

function Members({ board, members, canConfigure }: { board: Board; members: User[]; canConfigure: boolean }) {
    if (members.length === 0) {
        return null;
    }

    const label = t('board.header.members', { count: members.length });
    const stack = <AvatarStack users={members} max={4} description={() => ''} />;

    if (!canConfigure) {
        return (
            <span
                role="img"
                aria-label={t('board.header.members_list', {
                    names: members.map((member) => member.name).join(', '),
                })}
            >
                {stack}
            </span>
        );
    }

    return (
        <Tooltip label={label} align="end">
            <Link
                href={`/boards/${board.id}/edit`}
                className="flex items-center rounded-full p-0.5 transition-colors hover:bg-surface-hover max-sm:min-h-11"
            >
                {/* Named by its own text, not an `aria-label`: the initials beside it are no label a voice control could read. */}
                <span className="sr-only">{t('board.header.members_configure', { count: members.length })}</span>
                {stack}
            </Link>
        </Tooltip>
    );
}
