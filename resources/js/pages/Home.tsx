import { Link } from '@inertiajs/react';

import AppLayout from '../layouts/AppLayout';
import type { WorkspaceMembership } from '../types';

const roleLabels = { admin: 'Administrador', member: 'Miembro' };

export default function Home({ workspaces }: { workspaces: WorkspaceMembership[] }) {
    return (
        <AppLayout>
            <div className="flex items-center justify-between gap-4">
                <h1 className="text-2xl font-semibold">Espacios de trabajo</h1>
                <Link
                    href="/workspaces/create"
                    className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
                >
                    Nuevo espacio
                </Link>
            </div>

            {workspaces.length === 0 ? (
                <p className="mt-6 text-zinc-600">
                    Todavía no perteneces a ningún espacio. Crea uno para empezar a organizar a tu equipo.
                </p>
            ) : (
                <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {workspaces.map((workspace) => (
                        <li key={workspace.id}>
                            <Link
                                href={`/workspaces/${workspace.id}`}
                                className="block h-full rounded-lg border border-zinc-200 bg-white p-4 hover:border-zinc-400"
                            >
                                <h2 className="font-medium">{workspace.name}</h2>
                                {workspace.description && (
                                    <p className="mt-1 line-clamp-2 text-sm text-zinc-600">{workspace.description}</p>
                                )}
                                <p className="mt-3 text-sm text-zinc-600">{roleLabels[workspace.join.role]}</p>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </AppLayout>
    );
}
