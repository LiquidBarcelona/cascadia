import { Link, router } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';
import { Bell } from 'lucide-react';

import type { AppNotification, NotificationSummary } from '../types';
import Popover from './ui/Popover';
import Tooltip from './ui/Tooltip';

// Refreshes the bell when a notice arrives on the user's own channel.
export function NotificationUpdates({ userId }: { userId: number }) {
    useEcho(`users.${userId}`, 'NotificationReceived', () => router.reload({ only: ['notifications'] }));

    return null;
}

export default function NotificationBell({ notifications }: { notifications: NotificationSummary }) {
    const { unread_count, recent } = notifications;
    const label = unread_count === 1 ? '1 aviso sin leer' : `${unread_count} avisos sin leer`;

    return (
        <Popover
            label="Avisos"
            align="end"
            width="w-80 sm:w-96"
            trigger={({ ref, open, toggle }) => (
                <Tooltip label="Avisos">
                    <button
                        ref={ref}
                        type="button"
                        onClick={toggle}
                        aria-expanded={open}
                        aria-haspopup="true"
                        aria-label={`Avisos: ${label}`}
                        className="relative flex size-8 cursor-pointer items-center justify-center rounded-md
                            text-text-muted transition-colors hover:bg-surface-hover hover:text-text"
                    >
                        <Bell aria-hidden="true" className="size-4" />
                        {unread_count > 0 && (
                            <span
                                aria-hidden="true"
                                className="absolute top-0.5 right-0.5 min-w-4 rounded-full bg-danger px-1
                                    text-center text-[0.625rem] leading-4 font-semibold text-text-on-accent"
                            >
                                {unread_count > 99 ? '99+' : unread_count}
                            </span>
                        )}
                    </button>
                </Tooltip>
            )}
        >
            {({ close }) => (
                <>
                    <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
                        <h2 className="text-sm font-semibold">Avisos</h2>
                        {unread_count > 0 && (
                            <Link
                                href="/notifications/read"
                                method="post"
                                as="button"
                                preserveScroll
                                className="cursor-pointer rounded-sm text-xs font-medium text-accent-text
                                    hover:underline"
                            >
                                Marcar todo como leído
                            </Link>
                        )}
                    </div>

                    {recent.length === 0 ? (
                        <p className="px-3 py-8 text-center text-sm text-text-muted">No tienes avisos.</p>
                    ) : (
                        <ul className="divide-y divide-border">
                            {recent.map((notification) => (
                                <li key={notification.id}>
                                    <NotificationItem notification={notification} onOpen={close} />
                                </li>
                            ))}
                        </ul>
                    )}
                </>
            )}
        </Popover>
    );
}

function NotificationItem({ notification, onOpen }: { notification: AppNotification; onOpen: () => void }) {
    const unread = notification.read_at === null;

    return (
        <Link
            href={`/notifications/${notification.id}`}
            method="put"
            as="button"
            onClick={onOpen}
            className={`block w-full cursor-pointer px-3 py-2.5 text-left text-sm transition-colors
                hover:bg-surface-hover ${unread ? 'bg-accent-soft/60' : ''}`}
        >
            <span className="flex items-start gap-2">
                <span
                    aria-hidden="true"
                    className={`mt-1.5 size-1.5 shrink-0 rounded-full ${unread ? 'bg-accent' : 'bg-transparent'}`}
                />
                <span>
                    <span className={unread ? 'font-medium' : 'text-text-muted'}>{describe(notification)}</span>
                    {unread && <span className="sr-only"> (sin leer)</span>}
                    <time dateTime={notification.created_at} className="mt-0.5 block text-xs text-text-subtle">
                        {formatTime(notification.created_at)}
                    </time>
                </span>
            </span>
        </Link>
    );
}

function describe({ type, data }: AppNotification): string {
    switch (type) {
        case 'card_assigned':
            return `${data.actor} te ha asignado «${data.card}» en ${data.board}`;
        case 'comment_mention':
            return `${data.actor} te ha mencionado en «${data.card}» de ${data.board}`;
        case 'card_moved':
            return `${data.actor} ha movido «${data.card}» a ${data.column} en ${data.board}`;
        case 'card_commented':
            return `${data.actor} ha comentado en «${data.card}» de ${data.board}`;
        case 'card_due_soon':
            return `«${data.card}» de ${data.board} vence pronto`;
    }
}

function formatTime(timestamp: string): string {
    return new Date(timestamp).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' });
}
