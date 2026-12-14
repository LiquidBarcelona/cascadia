import { router } from '@inertiajs/react';
import { type ReactNode, useId, useRef, useState } from 'react';

import { t } from '../i18n';
import Button from './Button';
import { onFailure } from './Toast';

interface Props {
    title: string;
    message: string;
    /** The confirm button, e.g. 'Eliminar'. */
    confirmLabel: string;
    /** The request the confirmation sends. */
    href: string;
    method?: 'delete' | 'post';
    /** Said in a toast when the request fails, e.g. «No se ha eliminado el adjunto». */
    failure: string;
    /** The button that asks; it calls `open`. */
    trigger: (open: () => void) => ReactNode;
}

/**
 * Asks before a destructive action that cannot be undone, like a definitive
 * delete. Anything that can be undone archives at once and offers 'Deshacer'
 * in a toast instead.
 */
export default function ConfirmDialog({
    title,
    message,
    confirmLabel,
    href,
    method = 'delete',
    failure,
    trigger,
}: Props) {
    const dialog = useRef<HTMLDialogElement>(null);
    const [sending, setSending] = useState(false);
    const id = useId();

    // showModal() focuses the first button, Cancel: the safe default for Enter.
    const open = () => dialog.current?.showModal();
    const close = () => dialog.current?.close();

    const confirm = () => {
        router.visit(href, {
            method,
            preserveScroll: true,
            preserveState: true,
            onStart: () => setSending(true),
            onFinish: () => {
                setSending(false);
                close();
            },
            ...onFailure(`${failure}.`),
        });
    };

    return (
        <>
            {trigger(open)}
            <dialog
                ref={dialog}
                aria-labelledby={`${id}-title`}
                aria-describedby={`${id}-message`}
                // A dialog nested in the card panel: React would pass these up to the panel and close it too.
                onClose={(event) => event.stopPropagation()}
                onCancel={(event) => {
                    event.stopPropagation();
                    if (sending) {
                        event.preventDefault();
                    }
                }}
                className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-border bg-surface-overlay
                    p-0 text-text shadow-lg backdrop:bg-surface-backdrop"
            >
                <div className="flex flex-col gap-2 p-4">
                    <h2 id={`${id}-title`} className="font-semibold">
                        {title}
                    </h2>
                    <p id={`${id}-message`} className="text-sm text-text-muted">
                        {message}
                    </p>
                    <div className="mt-2 flex justify-end gap-2">
                        <Button disabled={sending} onClick={close}>
                            {t('common.cancel')}
                        </Button>
                        <Button variant="danger" loading={sending} onClick={confirm}>
                            {confirmLabel}
                        </Button>
                    </div>
                </div>
            </dialog>
        </>
    );
}
