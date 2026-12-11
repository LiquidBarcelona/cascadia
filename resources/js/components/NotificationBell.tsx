import { Link, router } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';

import type { AppNotification, NotificationSummary } from '../types';

// Refreshes the bell when a notice arrives on the user's own channel.
export function NotificationUpdates({ userId }: { userId: number }) {
    useEcho(`users.${userId}`, 'NotificationReceived', () => router.reload({ only: ['notifications'] }));

    return null;
}

export default function NotificationBell({ notifications }: { notifications: NotificationSummary }) {
    const { unread_count, recent } = notifications;
    const label = unread_count === 1 ? '1 aviso sin leer' : `${unread_count} avisos sin leer`;

    return (
        <details className="relative">
            <summary
                aria-label={`Avisos: ${label}`}
                className="relative flex cursor-pointer list-none items-center rounded-md px-2 py-1.5 hover:bg-zinc-100"
            >
                <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="size-5 fill-none stroke-current stroke-2 text-zinc-700"
                >
                    <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                </svg>
                {unread_count > 0 && (
                    <span
                        aria-hidden="true"
                        className="absolute -top-0.5 -right-0.5 min-w-5 rounded-full bg-red-600 px-1 text-center text-xs font-semibold text-white"
                    >
                        {unread_count > 99 ? '99+' : unread_count}
                    </span>
                )}
            </summary>

            <div className="absolute right-0 z-10 mt-2 w-80 rounded-md border border-zinc-200 bg-white shadow-lg">
                <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-2">
                    <h2 className="text-sm font-semibold">Avisos</h2>
                    {unread_count > 0 && (
                        <Link
                            href="/notifications/read"
                            method="post"
                            as="button"
                            preserveScroll
                            className="text-sm text-blue-700 hover:underline"
                        >
                            Marcar todo como leído
                        </Link>
                    )}
                </div>

                {recent.length === 0 ? (
                    <p className="px-4 py-6 text-center text-sm text-zinc-600">No tienes avisos.</p>
                ) : (
                    <ul className="max-h-96 divide-y divide-zinc-100 overflow-y-auto">
                        {recent.map((notification) => (
                            <li key={notification.id}>
                                <NotificationItem notification={notification} />
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </details>
    );
}

function NotificationItem({ notification }: { notification: AppNotification }) {
    const unread = notification.read_at === null;

    return (
        <Link
            href={`/notifications/${notification.id}`}
            method="put"
            as="button"
            onClick={(event) => event.currentTarget.closest('details')?.removeAttribute('open')}
            className={`block w-full px-4 py-3 text-left text-sm hover:bg-zinc-100 ${unread ? 'bg-blue-50' : ''}`}
        >
            <span className="flex items-start gap-2">
                <span
                    aria-hidden="true"
                    className={`mt-1.5 size-2 shrink-0 rounded-full ${unread ? 'bg-blue-600' : 'bg-transparent'}`}
                />
                <span>
                    <span className={unread ? 'font-medium' : ''}>{describe(notification)}</span>
                    {unread && <span className="sr-only"> (sin leer)</span>}
                    <time dateTime={notification.created_at} className="mt-0.5 block text-xs text-zinc-600">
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
