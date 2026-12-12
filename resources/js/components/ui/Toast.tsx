import { usePage } from '@inertiajs/react';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { SharedProps } from '../../types';
import Button from './Button';
import IconButton from './IconButton';

export type ToastTone = 'success' | 'danger';

/** A button on the toast, like 'Deshacer'; using it dismisses the toast. */
export interface ToastAction {
    label: string;
    run: () => void;
}

interface Notice {
    id: number;
    message: string;
    tone: ToastTone;
    action?: ToastAction;
}

const LIFETIME: Record<ToastTone, number> = { success: 6000, danger: 9000 };

/**
 * Errors a handler refuses an action with, as opposed to the validation errors
 * a form shows next to its own fields. They have no field to sit beside, so
 * they are announced here. `position` and `column_id` come from a card or
 * column move, which has no form at all.
 */
export const ACTION_ERRORS = ['board', 'card', 'member', 'position', 'column_id'] as const;

const TOAST_EVENT = 'cascadia:toast';

/**
 * Announces a message from code that has no page prop to carry it, like a
 * failed background request whose form is already gone.
 */
export function toast(message: string, tone: ToastTone = 'danger', action?: ToastAction) {
    window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: { message, tone, action } }));
}

const tones: Record<ToastTone, { icon: typeof CircleCheck; className: string }> = {
    success: { icon: CircleCheck, className: 'text-success' },
    danger: { icon: CircleAlert, className: 'text-danger' },
};

export default function Toast({
    message,
    tone,
    action,
    onDismiss,
}: {
    message: string;
    tone: ToastTone;
    action?: ToastAction;
    onDismiss: () => void;
}) {
    const { icon: Icon, className } = tones[tone];

    return (
        <div
            role="status"
            className="animate-toast-in pointer-events-auto flex w-80 max-w-[calc(100vw-2rem)] items-start gap-2
                rounded-lg border border-border bg-surface-overlay py-2 pr-2 pl-3 shadow-lg"
        >
            <Icon aria-hidden="true" className={`mt-0.5 size-4 shrink-0 ${className}`} />
            <p className="flex-1 text-sm text-text">{message}</p>
            {action && (
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                        onDismiss();
                        action.run();
                    }}
                >
                    {action.label}
                </Button>
            )}
            <IconButton label="Cerrar aviso" size="sm" onClick={onDismiss}>
                <X aria-hidden="true" className="size-4" />
            </IconButton>
        </div>
    );
}

/** Shows the flash message and the action errors of every page. */
export function Toasts() {
    const { status, errors } = usePage<SharedProps & { errors: Record<string, string> }>().props;
    const [notices, setNotices] = useState<Notice[]>([]);
    const shown = useRef(new Map<string, string>());
    const host = useRef<HTMLDivElement>(null);
    const next = useRef(0);

    const dismiss = useCallback((id: number) => {
        setNotices((current) => {
            const gone = current.find((notice) => notice.id === id);
            // Forget it, so the very same message can be announced again later.
            if (gone && shown.current.get(gone.tone) === gone.message) {
                shown.current.delete(gone.tone);
            }

            return current.filter((notice) => notice.id !== id);
        });
    }, []);

    const announce = useCallback((message: string, tone: ToastTone, action?: ToastAction) => {
        if (shown.current.get(tone) === message) {
            return;
        }
        shown.current.set(tone, message);
        next.current += 1;
        const id = next.current;
        setNotices((current) => [...current, { id, message, tone, action }]);
    }, []);

    useEffect(() => {
        const listener = (event: Event) => {
            const { message, tone, action } = (
                event as CustomEvent<{ message: string; tone: ToastTone; action?: ToastAction }>
            ).detail;
            announce(message, tone, action);
        };
        window.addEventListener(TOAST_EVENT, listener);

        return () => window.removeEventListener(TOAST_EVENT, listener);
    }, [announce]);

    useEffect(() => {
        if (status) {
            announce(status, 'success');
        } else {
            shown.current.delete('success');
        }
    }, [status, announce]);

    const failure = ACTION_ERRORS.map((key) => errors?.[key]).find(Boolean) ?? null;

    useEffect(() => {
        if (failure) {
            announce(failure, 'danger');
        } else {
            shown.current.delete('danger');
        }
    }, [failure, announce]);

    useEffect(() => {
        if (notices.length === 0) {
            return;
        }
        // The top layer: toasts have to stay readable over the open card dialog.
        host.current?.showPopover();
        const timers = notices.map((notice) => setTimeout(() => dismiss(notice.id), LIFETIME[notice.tone]));

        return () => timers.forEach(clearTimeout);
    }, [notices, dismiss]);

    useEffect(() => {
        if (notices.length === 0) {
            host.current?.hidePopover();
        }
    }, [notices]);

    return (
        // No display utility on the popover itself: it would beat the browser's own
        // `display: none` for a closed one and the host would never go away.
        <div
            ref={host}
            popover="manual"
            className="fixed inset-x-0 top-auto bottom-0 m-0 w-full border-0 bg-transparent p-0"
        >
            <div className="pointer-events-none flex flex-col items-center gap-2 p-4 sm:items-end">
                {notices.map((notice) => (
                    <Toast
                        key={notice.id}
                        message={notice.message}
                        tone={notice.tone}
                        action={notice.action}
                        onDismiss={() => dismiss(notice.id)}
                    />
                ))}
            </div>
        </div>
    );
}
