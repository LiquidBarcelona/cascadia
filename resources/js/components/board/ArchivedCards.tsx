import { Link } from '@inertiajs/react';
import { ArchiveRestore, Trash2 } from 'lucide-react';

import type { Card } from '../../types';
import ActionButton from '../ui/ActionButton';
import Button from '../ui/Button';
import ConfirmDialog from '../ui/ConfirmDialog';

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
                                <ActionButton
                                    href={`/cards/${card.id}/archive`}
                                    method="delete"
                                    failure={`No se ha restaurado la tarjeta ${card.title}`}
                                    size="sm"
                                    aria-label={`Restaurar: ${card.title}`}
                                >
                                    <ArchiveRestore aria-hidden="true" className="size-3.5" />
                                    Restaurar
                                </ActionButton>
                            )}
                            {canDelete && (
                                <ConfirmDialog
                                    title="¿Eliminar la tarjeta para siempre?"
                                    message={`«${card.title}» se eliminará con sus comentarios, su checklist y sus adjuntos. No se puede deshacer.`}
                                    confirmLabel="Eliminar"
                                    href={`/cards/${card.id}`}
                                    failure={`No se ha eliminado la tarjeta «${card.title}»`}
                                    trigger={(open) => (
                                        <Button
                                            variant="danger"
                                            size="sm"
                                            onClick={open}
                                            aria-label={`Eliminar definitivamente: ${card.title}`}
                                        >
                                            <Trash2 aria-hidden="true" className="size-3.5" />
                                            Eliminar
                                        </Button>
                                    )}
                                />
                            )}
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    );
}
