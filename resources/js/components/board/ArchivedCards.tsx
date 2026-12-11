import { Link, usePage } from '@inertiajs/react';

import type { Card } from '../../types';

export default function ArchivedCards({
    cards,
    canRestore,
    canDelete,
}: {
    cards: Card[];
    canRestore: boolean;
    canDelete: boolean;
}) {
    const { errors } = usePage().props;

    return (
        <details className="mt-6">
            <summary className="cursor-pointer text-sm font-medium text-zinc-600 hover:text-zinc-900">
                Tarjetas archivadas ({cards.length})
            </summary>
            {errors.card && <p className="mt-2 text-sm text-red-600">{errors.card}</p>}
            <ul className="mt-3 max-w-md divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
                {cards.map((card) => (
                    <li key={card.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2">
                        <span className="flex min-w-0 flex-col">
                            <Link href={`/cards/${card.id}`} preserveScroll className="hover:underline">
                                {card.title}
                            </Link>
                            <span className="text-sm text-zinc-600">
                                {card.column?.name}
                                {card.column?.archived_at && ' (columna archivada)'}
                            </span>
                        </span>
                        <span className="flex gap-3 text-sm font-medium">
                            {canRestore && !card.column?.archived_at && (
                                <Link
                                    href={`/cards/${card.id}/archive`}
                                    method="delete"
                                    as="button"
                                    preserveScroll
                                    aria-label={`Restaurar: ${card.title}`}
                                    className="text-zinc-700 hover:text-zinc-900"
                                >
                                    Restaurar
                                </Link>
                            )}
                            {canDelete && (
                                <Link
                                    href={`/cards/${card.id}`}
                                    method="delete"
                                    as="button"
                                    preserveScroll
                                    onBefore={() =>
                                        confirm(`¿Eliminar «${card.title}» para siempre? No se puede deshacer.`)
                                    }
                                    aria-label={`Eliminar definitivamente: ${card.title}`}
                                    className="text-red-700 hover:text-red-900"
                                >
                                    Eliminar
                                </Link>
                            )}
                        </span>
                    </li>
                ))}
            </ul>
        </details>
    );
}
