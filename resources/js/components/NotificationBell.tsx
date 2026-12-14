import { Link, router } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';
import { Bell } from 'lucide-react';

import type { AppNotification, NotificationSummary } from '../types';
import { isoDate, localToday, toDate } from './DueDate';
import { intlLocale, t, tc } from './i18n';
import { iconButtonClasses } from './ui/IconButton';
import Popover from './ui/Popover';
import Tooltip from './ui/Tooltip';

// Refreshes the bell when a notice arrives on the user's own channel.
export function NotificationUpdates({ userId }: { userId: number }) {
    useEcho(`users.${userId}`, 'NotificationReceived', () => router.reload({ only: ['notifications'] }));

    return null;
}

export default function NotificationBell({ notifications }: { notifications: NotificationSummary }) {
    const { unread_count, recent } = notifications;
    const label = tc('layout.notifications.unread', unread_count);

    return (
        <Popover
            label={t('layout.notifications.title')}
            align="end"
            width="w-80 sm:w-96"
            trigger={({ ref, open, toggle }) => (
                <Tooltip label={t('layout.notifications.title')}>
                    <button
                        ref={ref}
                        type="button"
                        onClick={toggle}
                        aria-expanded={open}
                        aria-haspopup="true"
                        aria-label={t('layout.notifications.button_label', { unread: label })}
                        className={iconButtonClasses({ className: 'relative' })}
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
                        <h2 className="text-sm font-semibold">{t('layout.notifications.title')}</h2>
                        {unread_count > 0 && (
                            <Link
                                href="/notifications/read"
                                method="post"
                                as="button"
                                preserveScroll
                                className="cursor-pointer rounded-sm text-xs font-medium text-accent-text
                                    hover:underline"
                            >
                                {t('layout.notifications.mark_all_read')}
                            </Link>
                        )}
                    </div>

                    {recent.length === 0 ? (
                        <p className="px-3 py-8 text-center text-sm text-text-muted">
                            {t('layout.notifications.empty')}
                        </p>
                    ) : (
                        <div className="max-h-[min(32rem,70dvh)] overflow-y-auto">
                            {byDay(recent).map(({ day, notifications: ofDay }) => (
                                <section key={day} aria-label={dayLabel(day)}>
                                    <h3
                                        aria-hidden="true"
                                        className="sticky top-0 border-b border-border bg-surface-raised px-3 py-1.5
                                            text-xs font-semibold text-text-subtle"
                                    >
                                        {dayLabel(day)}
                                    </h3>
                                    <ul className="divide-y divide-border">
                                        {ofDay.map((notification) => (
                                            <li key={notification.id}>
                                                <NotificationItem notification={notification} onOpen={close} />
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            ))}
                        </div>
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
                    {unread && <span className="sr-only"> {t('layout.notifications.unread_hint')}</span>}
                    <time dateTime={notification.created_at} className="mt-0.5 block text-xs text-text-subtle">
                        {formatTime(notification.created_at)}
                    </time>
                </span>
            </span>
        </Link>
    );
}

function describe({ type, data }: AppNotification): string {
    return t(`layout.notifications.${type}`, {
        actor: data.actor ?? '',
        card: data.card,
        board: data.board,
        column: data.column ?? '',
    });
}

/** Newest day first, as the notices already come; each day is a local calendar day. */
function byDay(notifications: AppNotification[]): { day: string; notifications: AppNotification[] }[] {
    const days: { day: string; notifications: AppNotification[] }[] = [];
    for (const notification of notifications) {
        const day = isoDate(new Date(notification.created_at));
        const last = days.at(-1);
        if (last?.day === day) {
            last.notifications.push(notification);
        } else {
            days.push({ day, notifications: [notification] });
        }
    }

    return days;
}

function dayLabel(day: string): string {
    if (day === localToday()) {
        return t('dates.today');
    }
    if (day === localToday(-1)) {
        return t('dates.yesterday');
    }
    const date = toDate(day);
    const thisYear = date.getFullYear() === new Date().getFullYear();
    const label = date.toLocaleDateString(intlLocale(), {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: thisYear ? undefined : 'numeric',
    });

    return label.charAt(0).toUpperCase() + label.slice(1);
}

function formatTime(timestamp: string): string {
    return new Date(timestamp).toLocaleTimeString(intlLocale(), { hour: '2-digit', minute: '2-digit' });
}
