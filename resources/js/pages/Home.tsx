import { Link } from '@inertiajs/react';
import { Plus } from 'lucide-react';

import { buttonClasses } from '../components/ui/Button';
import AppLayout from '../layouts/AppLayout';
import type { WorkspaceMembership } from '../types';

const roleLabels = { admin: 'Administrador', member: 'Miembro' };

export default function Home({ workspaces }: { workspaces: WorkspaceMembership[] }) {
    return (
        <AppLayout>
            <div className="flex items-center justify-between gap-4">
                <h1 className="text-xl font-semibold tracking-tight">Espacios de trabajo</h1>
                <Link href="/workspaces/create" className={buttonClasses({ variant: 'primary' })}>
                    <Plus aria-hidden="true" className="size-4" />
                    Nuevo espacio
                </Link>
            </div>

            {workspaces.length === 0 ? (
                <p className="mt-10 max-w-md text-sm text-text-muted">
                    Todavía no perteneces a ningún espacio. Crea uno para empezar a organizar a tu equipo.
                </p>
            ) : (
                <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {workspaces.map((workspace) => (
                        <li key={workspace.id}>
                            <Link
                                href={`/workspaces/${workspace.id}`}
                                className="flex h-full flex-col rounded-lg border border-border bg-surface-raised p-3
                                    transition-colors hover:border-border-strong hover:bg-surface-hover"
                            >
                                <h2 className="font-medium">{workspace.name}</h2>
                                {workspace.description && (
                                    <p className="mt-1 line-clamp-2 text-sm text-text-muted">{workspace.description}</p>
                                )}
                                <p className="mt-3 text-xs text-text-subtle">{roleLabels[workspace.join.role]}</p>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </AppLayout>
    );
}
