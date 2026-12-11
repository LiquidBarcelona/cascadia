import { Link } from '@inertiajs/react';

import type { Column } from '../../types';

export default function ArchivedColumns({ columns }: { columns: Column[] }) {
    return (
        <details className="mt-6">
            <summary className="cursor-pointer text-sm font-medium text-zinc-600 hover:text-zinc-900">
                Columnas archivadas ({columns.length})
            </summary>
            <ul className="mt-3 max-w-md divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
                {columns.map((column) => (
                    <li key={column.id} className="flex items-center justify-between gap-4 px-4 py-2">
                        <span>{column.name}</span>
                        <Link
                            href={`/columns/${column.id}/archive`}
                            method="delete"
                            as="button"
                            preserveScroll
                            className="text-sm font-medium text-zinc-700 hover:text-zinc-900"
                        >
                            Restaurar
                        </Link>
                    </li>
                ))}
            </ul>
        </details>
    );
}
