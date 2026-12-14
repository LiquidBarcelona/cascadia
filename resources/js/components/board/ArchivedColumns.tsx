import { ArchiveRestore } from 'lucide-react';

import type { Column } from '../../types';
import { t } from '../i18n';
import ActionButton from '../ui/ActionButton';

export default function ArchivedColumns({ columns }: { columns: Column[] }) {
    return (
        <section aria-labelledby="archived-columns">
            <h3 id="archived-columns" className="mb-2 text-sm font-semibold text-text">
                {t('board.archived.columns', { count: columns.length })}
            </h3>
            <ul className="divide-y divide-border rounded-lg border border-border bg-surface-raised">
                {columns.map((column) => (
                    <li key={column.id} className="flex items-center justify-between gap-3 px-3 py-2">
                        <span className="min-w-0 truncate text-sm">{column.name}</span>
                        <ActionButton
                            href={`/columns/${column.id}/archive`}
                            method="delete"
                            failure={t('board.archive.column_not_restored', { column: column.name })}
                            size="sm"
                            aria-label={t('board.archived.restore_label', { name: column.name })}
                        >
                            <ArchiveRestore aria-hidden="true" className="size-3.5" />
                            {t('common.restore')}
                        </ActionButton>
                    </li>
                ))}
            </ul>
        </section>
    );
}
