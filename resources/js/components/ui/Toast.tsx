import { usePage } from '@inertiajs/react';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

import type { SharedProps } from '../../types';
import { t } from '../i18n';
import { isTyping } from '../isTyping';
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
    /** When it goes away on its own, so a newer toast does not restart its clock. */
    expiresAt: number;
}

const LIFETIME: Record<ToastTone, number> = { success: 6000, danger: 9000 };

/**
 * Errors a handler refuses an action with, as opposed to the validation errors
 * a form shows next to its own fields. They have no field to sit beside, so
 * they are announced here. `position` and `column_id` come from a card or
 * column move, which has no form at all.
 */
export const ACTION_ERRORS = ['board', 'card', 'member', 'position', 'column_id'] as const;

/*
 * The toasts live outside React, so a toast raised just before a visit (an
 * undo offered for an archived board) outlives the page it was raised on.
 */
let notices: Notice[] = [];
let next = 0;
/** The message each tone shows now, so the same words are not announced twice. */
const shown = new Map<ToastTone, string>();
const listeners = new Set<() => void>();

function publish(current: Notice[]) {
    notices = current;
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
    listeners.add(listener);

    return () => listeners.delete(listener);
}

const none: Notice[] = [];

function dismiss(id: number) {
    const gone = notices.find((notice) => notice.id === id);
    if (!gone) {
        return;
    }
    // Forget it, so the very same message can be announced again later.
    if (shown.get(gone.tone) === gone.message) {
        shown.delete(gone.tone);
    }
    publish(notices.filter((notice) => notice.id !== id));
}

/**
 * Announces a message from code that has no page prop to carry it, like a
 * failed background request whose form is already gone. Returns what takes
 * the toast away again, e.g. an undo offer whose action has failed.
 */
export function toast(message: string, tone: ToastTone = 'danger', action?: ToastAction): () => void {
    if (shown.get(tone) === message) {
        return () => {};
    }
    shown.set(tone, message);
    next += 1;
    const id = next;
    publish([...notices, { id, message, tone, action, expiresAt: Date.now() + LIFETIME[tone] }]);

    return () => dismiss(id);
}

/**
 * Visit callbacks for a request that failed without a validation answer: a
 * server error or no connection. They toast `message`, and return false so
 * Inertia does not put its error page over the board; an optimistic change
 * has already been put back by then.
 */
export function onFailure(message: string, before: () => void = () => {}) {
    const failed = () => {
        before();
        toast(message);

        return false;
    };

    return { onHttpException: failed, onNetworkError: failed };
}

/** Runs the newest undo still on screen, for Ctrl/Cmd+Z; false when there is none. */
function undoLatest(): boolean {
    const latest = notices.findLast((notice) => notice.action);
    if (!latest?.action) {
        return false;
    }
    dismiss(latest.id);
    latest.action.run();

    return true;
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
            <IconButton label={t('layout.ui.dismiss_toast')} size="sm" onClick={onDismiss}>
                <X aria-hidden="true" className="size-4" />
            </IconButton>
        </div>
    );
}

/**
 * The innermost open modal dialog. A modal makes everything outside it inert,
 * a top-layer popover included, so the toasts move into it to stay clickable.
 */
function useModalHost(): HTMLDialogElement | null {
    const [modal, setModal] = useState<HTMLDialogElement | null>(null);

    useEffect(() => {
        const find = () =>
            setModal([...document.querySelectorAll('dialog')].findLast((d) => d.matches(':modal')) ?? null);
        const observer = new MutationObserver(find);
        // childList too: a page change can take an open dialog away without closing it.
        observer.observe(document.body, {
            subtree: true,
            childList: true,
            attributeFilter: ['open'],
        });
        find();

        return () => observer.disconnect();
    }, []);

    return modal;
}

/** Shows the flash message and the action errors of every page. */
export function Toasts() {
    const { status, errors } = usePage<SharedProps & { errors: Record<string, string> }>().props;
    const current = useSyncExternalStore(
        subscribe,
        () => notices,
        () => none,
    );
    const host = useRef<HTMLDivElement>(null);
    const modal = useModalHost();

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (
                (event.metaKey || event.ctrlKey) &&
                !event.shiftKey &&
                !event.altKey &&
                event.key.toLowerCase() === 'z' &&
                !event.defaultPrevented &&
                !isTyping(event.target) &&
                undoLatest()
            ) {
                event.preventDefault();
            }
        };
        window.addEventListener('keydown', onKeyDown);

        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    useEffect(() => {
        if (status) {
            toast(status, 'success');
        } else if (!notices.some((notice) => notice.tone === 'success')) {
            shown.delete('success');
        }
    }, [status]);

    const failure = ACTION_ERRORS.map((key) => errors?.[key]).find(Boolean) ?? null;

    useEffect(() => {
        if (failure) {
            toast(failure, 'danger');
        } else if (!notices.some((notice) => notice.tone === 'danger')) {
            shown.delete('danger');
        }
    }, [failure]);

    useEffect(() => {
        // A page change can take the dialog the toasts were moved into away with it,
        // and the top layer is closed to whatever is no longer in the document.
        if (!host.current?.isConnected) {
            return;
        }

        if (current.length === 0) {
            host.current.hidePopover();

            return;
        }
        // The top layer: toasts have to stay readable over the open card dialog,
        // and are raised again so they sit above a dialog opened after them.
        host.current.hidePopover();
        host.current.showPopover();
        const timers = current.map((notice) =>
            setTimeout(() => dismiss(notice.id), Math.max(0, notice.expiresAt - Date.now())),
        );

        return () => timers.forEach(clearTimeout);
    }, [current, modal]);

    const toasts = (
        // No display utility on the popover itself: it would beat the browser's own
        // `display: none` for a closed one and the host would never go away.
        <div
            ref={host}
            popover="manual"
            className="fixed inset-x-0 top-auto bottom-0 m-0 w-full border-0 bg-transparent p-0"
        >
            <div className="pointer-events-none flex flex-col items-center gap-2 p-4 sm:items-end">
                {current.map((notice) => (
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

    return modal ? createPortal(toasts, modal) : toasts;
}
