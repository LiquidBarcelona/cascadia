import { Link } from '@inertiajs/react';

import AppLayout from '../../layouts/AppLayout';
import type { Workspace } from '../../types';

export default function Show({ workspace }: { workspace: Workspace }) {
    return (
        <AppLayout>
            <Link href="/" className="text-sm font-medium text-zinc-600 hover:text-zinc-900">
                ← Espacios de trabajo
            </Link>
            <h1 className="mt-2 text-2xl font-semibold">{workspace.name}</h1>
            {workspace.description && <p className="mt-2 whitespace-pre-line text-zinc-600">{workspace.description}</p>}
            <p className="mt-6 text-zinc-600">Aquí verás los tableros de este espacio.</p>
        </AppLayout>
    );
}
