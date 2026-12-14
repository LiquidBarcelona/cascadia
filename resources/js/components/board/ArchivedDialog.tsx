import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';

import type { Card, Column } from '../../types';
import { t } from '../i18n';
import IconButton from '../ui/IconButton';
import ArchivedCards from './ArchivedCards';
import ArchivedColumns from './ArchivedColumns';

interface Props {
    open: boolean;
    onClose: () => void;
    cards: Card[];
    columns: Column[];
    canRestoreCards: boolean;
    canDeleteCards: boolean;
}

export default function ArchivedDialog({ open, onClose, cards, columns, canRestoreCards, canDeleteCards }: Props) {
    const dialog = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        if (open && !dialog.current?.open) {
            dialog.current?.showModal();
        }
        if (!open && dialog.current?.open) {
            dialog.current.close();
        }
    }, [open]);

    return (
        <dialog
            ref={dialog}
            aria-labelledby="archived-title"
            onClose={onClose}
            className="m-auto max-h-[88vh] w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-xl border
                border-border bg-surface-overlay p-0 text-text shadow-lg backdrop:bg-surface-backdrop"
        >
            {/* The flex layout lives here: a display utility on the dialog would keep it visible when closed. */}
            <div className="flex max-h-[88vh] flex-col">
                <header className="flex items-center gap-2 border-b border-border px-4 py-2.5">
                    <h2 id="archived-title" className="min-w-0 flex-1 font-semibold">
                        {t('board.archived.title')}
                    </h2>
                    <IconButton label={t('common.close')} size="sm" align="end" onClick={onClose}>
                        <X aria-hidden="true" className="size-4" />
                    </IconButton>
                </header>
                <div className="flex flex-col gap-5 overflow-y-auto p-4">
                    {cards.length > 0 && (
                        <ArchivedCards cards={cards} canRestore={canRestoreCards} canDelete={canDeleteCards} />
                    )}
                    {columns.length > 0 && <ArchivedColumns columns={columns} />}
                    {cards.length === 0 && columns.length === 0 && (
                        <p className="text-sm text-text-muted">{t('board.archived.empty')}</p>
                    )}
                </div>
            </div>
        </dialog>
    );
}
