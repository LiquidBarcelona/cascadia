import { Link } from '@inertiajs/react';

import ActivityList from '../../components/ActivityList';
import AppLayout from '../../layouts/AppLayout';
import type { Activity as ActivityEntry, Board, Paginator, Workspace } from '../../types';

interface Props {
    board: Board;
    workspace: Workspace;
    activities: Paginator<ActivityEntry>;
}

export default function Activity({ board, workspace, activities }: Props) {
    return (
        <AppLayout>
            <Link href={`/boards/${board.id}`} className="text-sm font-medium text-zinc-600 hover:text-zinc-900">
                ← {board.name}
            </Link>
            <h1 className="mt-2 text-2xl font-semibold">Actividad del tablero</h1>
            <p className="mt-1 text-sm text-zinc-600">{workspace.name}</p>

            <div className="mt-6 max-w-2xl">
                {activities.data.length === 0 ? (
                    <p className="text-zinc-600">Todavía no hay actividad en este tablero.</p>
                ) : (
                    <ActivityList activities={activities.data} showCard />
                )}
            </div>

            {activities.last_page > 1 && (
                <nav aria-label="Páginas" className="mt-6 flex flex-wrap gap-2 text-sm">
                    {activities.links.map((link, index) =>
                        link.url ? (
                            <Link
                                key={index}
                                href={link.url}
                                aria-current={link.active ? 'page' : undefined}
                                className={`rounded px-2 py-1 ${link.active ? 'bg-zinc-900 text-white' : 'hover:bg-zinc-100'}`}
                            >
                                {pageLabel(link.label)}
                            </Link>
                        ) : (
                            <span key={index} className="px-2 py-1 text-zinc-400">
                                {pageLabel(link.label)}
                            </span>
                        ),
                    )}
                </nav>
            )}
        </AppLayout>
    );
}

function pageLabel(label: string): string {
    if (label.includes('Previous')) {
        return '« Anterior';
    }
    if (label.includes('Next')) {
        return 'Siguiente »';
    }

    return label;
}
