import { Link } from '@inertiajs/react';
import { ArchiveRestore, Trash2 } from 'lucide-react';

import type { Card } from '../../types';
import { t } from '../i18n';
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
                {t('board.archived.cards', { count: cards.length })}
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
                                {card.column?.archived_at && ` ${t('board.archived.in_archived_column')}`}
                            </span>
                        </span>
                        <span className="flex gap-1.5">
                            {canRestore && !card.column?.archived_at && (
                                <ActionButton
                                    href={`/cards/${card.id}/archive`}
                                    method="delete"
                                    failure={t('board.archive.card_not_restored', { card: card.title })}
                                    size="sm"
                                    aria-label={t('board.archived.restore_label', { name: card.title })}
                                >
                                    <ArchiveRestore aria-hidden="true" className="size-3.5" />
                                    {t('common.restore')}
                                </ActionButton>
                            )}
                            {canDelete && (
                                <ConfirmDialog
                                    title={t('board.archived.delete_title')}
                                    message={t('board.archived.delete_message', { card: card.title })}
                                    confirmLabel={t('common.delete')}
                                    href={`/cards/${card.id}`}
                                    failure={t('board.archived.delete_failed', { card: card.title })}
                                    trigger={(open) => (
                                        <Button
                                            variant="danger"
                                            size="sm"
                                            onClick={open}
                                            aria-label={t('board.archived.delete_label', { card: card.title })}
                                        >
                                            <Trash2 aria-hidden="true" className="size-3.5" />
                                            {t('common.delete')}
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
