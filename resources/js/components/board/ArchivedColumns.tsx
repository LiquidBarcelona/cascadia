import { Link } from '@inertiajs/react';
import { ArchiveRestore, ChevronRight } from 'lucide-react';

import type { Column } from '../../types';
import { buttonClasses } from '../ui/Button';

export default function ArchivedColumns({ columns }: { columns: Column[] }) {
    return (
        <details className="group mt-4">
            <summary
                className="flex w-fit cursor-pointer list-none items-center gap-1 rounded-md px-1 py-1 text-sm
                    font-medium text-text-muted transition-colors hover:text-text"
            >
                <ChevronRight aria-hidden="true" className="size-3.5 transition-transform group-open:rotate-90" />
                Columnas archivadas ({columns.length})
            </summary>
            <ul className="mt-2 max-w-md divide-y divide-border rounded-lg border border-border bg-surface-raised">
                {columns.map((column) => (
                    <li key={column.id} className="flex items-center justify-between gap-3 px-3 py-2">
                        <span className="min-w-0 truncate text-sm">{column.name}</span>
                        <Link
                            href={`/columns/${column.id}/archive`}
                            method="delete"
                            as="button"
                            preserveScroll
                            aria-label={`Restaurar: ${column.name}`}
                            className={buttonClasses({ size: 'sm' })}
                        >
                            <ArchiveRestore aria-hidden="true" className="size-3.5" />
                            Restaurar
                        </Link>
                    </li>
                ))}
            </ul>
        </details>
    );
}
