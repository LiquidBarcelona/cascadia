import { Link } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';

import BoardTile, { BoardGrid, NewBoardTile, type TileBoard } from '../components/BoardTile';
import { t } from '../components/i18n';
import { buttonClasses } from '../components/ui/Button';
import AppLayout from '../layouts/AppLayout';
import type { WorkspaceMembership } from '../types';

interface WorkspaceBoards extends WorkspaceMembership {
    boards: TileBoard[];
}

interface Props {
    favourites: TileBoard[];
    recent: TileBoard[];
    workspaces: WorkspaceBoards[];
}

export default function Home({ favourites, recent, workspaces }: Props) {
    return (
        <AppLayout>
            <h1 className="sr-only">{t('home.title')}</h1>
            <div className="space-y-8">
                {favourites.length > 0 && (
                    <Section title={t('home.favourites')}>
                        <BoardGrid>
                            {favourites.map((board) => (
                                <BoardTile key={board.id} board={board} showWorkspace />
                            ))}
                        </BoardGrid>
                    </Section>
                )}

                {recent.length > 0 && (
                    <Section title={t('home.recent')}>
                        <BoardGrid>
                            {recent.map((board) => (
                                <BoardTile key={board.id} board={board} showWorkspace />
                            ))}
                        </BoardGrid>
                    </Section>
                )}

                <section>
                    <div className="flex items-center justify-between gap-4">
                        <h2 className="text-base font-semibold tracking-tight">{t('home.workspaces')}</h2>
                        <Link href="/workspaces/create" className={buttonClasses({ size: 'sm' })}>
                            <Plus aria-hidden="true" className="size-3.5" />
                            {t('home.new_workspace')}
                        </Link>
                    </div>

                    {workspaces.length === 0 ? (
                        <p className="mt-6 max-w-md text-sm text-text-muted">{t('home.no_workspaces')}</p>
                    ) : (
                        workspaces.map((workspace) => (
                            <section key={workspace.id} aria-labelledby={`workspace-${workspace.id}`} className="mt-5">
                                <div className="mb-2.5 flex flex-wrap items-baseline gap-x-2">
                                    <h3 id={`workspace-${workspace.id}`} className="text-sm font-semibold">
                                        <Link
                                            href={`/workspaces/${workspace.id}`}
                                            className="hover:text-accent-text hover:underline"
                                        >
                                            {workspace.name}
                                        </Link>
                                    </h3>
                                    <span className="text-xs text-text-subtle">
                                        {t(`workspace.roles.${workspace.join.role}`)}
                                    </span>
                                </div>
                                <BoardGrid>
                                    {workspace.boards.map((board) => (
                                        <BoardTile key={board.id} board={board} />
                                    ))}
                                    <NewBoardTile workspaceId={workspace.id} />
                                </BoardGrid>
                            </section>
                        ))
                    )}
                </section>
            </div>
        </AppLayout>
    );
}

/** The same heading as the workspaces one below, so the three sections read as one list. */
function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section>
            <h2 className="mb-3 text-base font-semibold tracking-tight">{title}</h2>
            {children}
        </section>
    );
}
