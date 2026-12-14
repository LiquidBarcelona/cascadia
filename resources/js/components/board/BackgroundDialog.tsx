import { router } from '@inertiajs/react';
import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import type { Board, BoardBackground } from '../../types';
import { t } from '../i18n';
import Button from '../ui/Button';
import IconButton from '../ui/IconButton';
import { toast } from '../ui/Toast';
import BackgroundPicker from './BackgroundPicker';

interface Props {
    board: Board;
    /** The background on show while choosing; `null` when the dialog is closed. */
    preview: BoardBackground | null;
    onPreview: (background: BoardBackground | null) => void;
}

/**
 * 'Cambiar fondo': every swatch picked repaints the board behind the dialog,
 * which keeps to the side with no dimming so the preview stays visible.
 * Cancelling puts the stored background back.
 */
export default function BackgroundDialog({ board, preview, onPreview }: Props) {
    const dialog = useRef<HTMLDialogElement>(null);
    const [saving, setSaving] = useState(false);
    const open = preview !== null;

    useEffect(() => {
        if (open && !dialog.current?.open) {
            dialog.current?.showModal();
            // The chosen swatch, not the close button: arrows preview at once, and programmatic focus would pop its tooltip.
            dialog.current?.querySelector<HTMLElement>('input:checked')?.focus();
        }
        if (!open && dialog.current?.open) {
            dialog.current.close();
        }
    }, [open]);

    const save = () => {
        if (preview === null || preview === board.background) {
            onPreview(null);
            return;
        }
        router.put(
            `/boards/${board.id}/background`,
            { background: preview },
            {
                preserveScroll: true,
                preserveState: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () => onPreview(null),
                onError: () => toast(t('board.background.failed'), 'danger'),
            },
        );
    };

    return (
        <dialog
            ref={dialog}
            aria-labelledby="background-title"
            onClose={() => onPreview(null)}
            className="mt-14 mr-3 ml-auto w-[calc(100%-1.5rem)] max-w-xs rounded-xl border border-border
                bg-surface-overlay p-0 text-text shadow-lg backdrop:bg-transparent sm:mr-4"
        >
            <div className="flex flex-col">
                <header className="flex items-center gap-2 border-b border-border px-4 py-2.5">
                    <h2 id="background-title" className="min-w-0 flex-1 font-semibold">
                        {t('board.background.title')}
                    </h2>
                    <IconButton label={t('common.cancel')} size="sm" align="end" onClick={() => onPreview(null)}>
                        <X aria-hidden="true" className="size-4" />
                    </IconButton>
                </header>
                <div className="p-4">
                    {preview !== null && <BackgroundPicker value={preview} onChange={onPreview} disabled={saving} />}
                </div>
                <footer className="flex justify-end gap-2 border-t border-border px-4 py-2.5">
                    <Button size="sm" variant="ghost" onClick={() => onPreview(null)}>
                        {t('common.cancel')}
                    </Button>
                    <Button size="sm" variant="primary" onClick={save} loading={saving}>
                        {t('common.save')}
                    </Button>
                </footer>
            </div>
        </dialog>
    );
}
