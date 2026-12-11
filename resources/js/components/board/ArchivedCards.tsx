import { Link } from '@inertiajs/react';
import { ArchiveRestore, Trash2 } from 'lucide-react';

import type { Card } from '../../types';
import { buttonClasses } from '../ui/Button';

export default function ArchivedCards({
    cards,
    canRestore,
    canDelete,
}: {
    cards: Card[];
    canRestore: boolean;
    canDelete: boolean;
}) {
    return (
        <section aria-labelledby="archived-cards">
            <h3 id="archived-cards" className="mb-2 text-sm font-semibold text-text">
                Tarjetas archivadas ({cards.length})
            </h3>
            <ul className="divide-y divide-border rounded-lg border border-border bg-surface-raised">
                {cards.map((card) => (
                    <li key={card.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2">
                        <span className="flex min-w-0 flex-col">
                            <Link
                                href={`/cards/${card.id}`}
                                preserveScroll
                                className="text-sm text-text hover:text-accent-text hover:underline"
                            >
                                {card.title}
                            </Link>
                            <span className="text-xs text-text-subtle">
                                {card.column?.name}
                                {card.column?.archived_at && ' (columna archivada)'}
                            </span>
                        </span>
                        <span className="flex gap-1.5">
                            {canRestore && !card.column?.archived_at && (
                                <Link
                                    href={`/cards/${card.id}/archive`}
                                    method="delete"
                                    as="button"
                                    preserveScroll
                                    preserveState
                                    aria-label={`Restaurar: ${card.title}`}
                                    className={buttonClasses({ size: 'sm' })}
                                >
                                    <ArchiveRestore aria-hidden="true" className="size-3.5" />
                                    Restaurar
                                </Link>
                            )}
                            {canDelete && (
                                <Link
                                    href={`/cards/${card.id}`}
                                    method="delete"
                                    as="button"
                                    preserveScroll
                                    preserveState
                                    onBefore={() =>
                                        confirm(`¿Eliminar «${card.title}» para siempre? No se puede deshacer.`)
                                    }
                                    aria-label={`Eliminar definitivamente: ${card.title}`}
                                    className={buttonClasses({ variant: 'danger', size: 'sm' })}
                                >
                                    <Trash2 aria-hidden="true" className="size-3.5" />
                                    Eliminar
                                </Link>
                            )}
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    );
}
