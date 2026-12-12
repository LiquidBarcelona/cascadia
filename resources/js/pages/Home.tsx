import { Link } from '@inertiajs/react';
import { Clock, Plus, Star } from 'lucide-react';
import type { ReactNode } from 'react';

import BoardTile, { BoardGrid, NewBoardTile, type TileBoard } from '../components/BoardTile';
import { buttonClasses } from '../components/ui/Button';
import AppLayout from '../layouts/AppLayout';
import type { WorkspaceMembership } from '../types';

const roleLabels = { admin: 'Administrador', member: 'Miembro' };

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
            <h1 className="sr-only">Inicio</h1>
            <div className="space-y-8">
                {favourites.length > 0 && (
                    <Section icon={<Star aria-hidden="true" className="size-4" />} title="Favoritos">
                        <BoardGrid>
                            {favourites.map((board) => (
                                <BoardTile key={board.id} board={board} showWorkspace />
                            ))}
                        </BoardGrid>
                    </Section>
                )}

                {recent.length > 0 && (
                    <Section icon={<Clock aria-hidden="true" className="size-4" />} title="Vistos recientemente">
                        <BoardGrid>
                            {recent.map((board) => (
                                <BoardTile key={board.id} board={board} showWorkspace />
                            ))}
                        </BoardGrid>
                    </Section>
                )}

                <section>
                    <div className="flex items-center justify-between gap-4">
                        <h2 className="text-base font-semibold tracking-tight">Espacios de trabajo</h2>
                        <Link href="/workspaces/create" className={buttonClasses({ size: 'sm' })}>
                            <Plus aria-hidden="true" className="size-3.5" />
                            Nuevo espacio
                        </Link>
                    </div>

                    {workspaces.length === 0 ? (
                        <p className="mt-6 max-w-md text-sm text-text-muted">
                            Todavía no perteneces a ningún espacio. Crea uno para empezar a organizar a tu equipo.
                        </p>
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
                                    <span className="text-xs text-text-subtle">{roleLabels[workspace.join.role]}</span>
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

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
    return (
        <section>
            <h2 className="mb-3 flex items-center gap-1.5 text-base font-semibold tracking-tight">
                <span className="text-text-subtle">{icon}</span>
                {title}
            </h2>
            {children}
        </section>
    );
}
