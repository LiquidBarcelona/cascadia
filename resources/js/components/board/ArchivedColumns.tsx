import { Link } from '@inertiajs/react';
import { ArchiveRestore } from 'lucide-react';

import type { Column } from '../../types';
import { buttonClasses } from '../ui/Button';

export default function ArchivedColumns({ columns }: { columns: Column[] }) {
    return (
        <section aria-labelledby="archived-columns">
            <h3 id="archived-columns" className="mb-2 text-sm font-semibold text-text">
                Columnas archivadas ({columns.length})
            </h3>
            <ul className="divide-y divide-border rounded-lg border border-border bg-surface-raised">
                {columns.map((column) => (
                    <li key={column.id} className="flex items-center justify-between gap-3 px-3 py-2">
                        <span className="min-w-0 truncate text-sm">{column.name}</span>
                        <Link
                            href={`/columns/${column.id}/archive`}
                            method="delete"
                            as="button"
                            preserveScroll
                            preserveState
                            aria-label={`Restaurar: ${column.name}`}
                            className={buttonClasses({ size: 'sm' })}
                        >
                            <ArchiveRestore aria-hidden="true" className="size-3.5" />
                            Restaurar
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}
