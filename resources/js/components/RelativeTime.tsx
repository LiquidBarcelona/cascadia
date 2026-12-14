import { useSyncExternalStore } from 'react';

import { intlLocale, t } from './i18n';
import Tooltip, { type TooltipAlign } from './ui/Tooltip';

const relative = new Intl.RelativeTimeFormat(intlLocale(), { style: 'short', numeric: 'auto' });
const relativeDays = new Intl.RelativeTimeFormat(intlLocale(), { numeric: 'auto' });
const exact = new Intl.DateTimeFormat(intlLocale(), { dateStyle: 'long', timeStyle: 'short' });
const shortDate = new Intl.DateTimeFormat(intlLocale(), { day: 'numeric', month: 'short' });
const shortDateWithYear = new Intl.DateTimeFormat(intlLocale(), { day: 'numeric', month: 'short', year: 'numeric' });

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** '5 min ago', with the exact date and time in a tooltip. */
export default function RelativeTime({
    timestamp,
    align = 'start',
    className = '',
}: {
    timestamp: string;
    align?: TooltipAlign;
    className?: string;
}) {
    const now = useMinute() * MINUTE;
    const date = new Date(timestamp);
    const full = exact.format(date);

    return (
        <Tooltip label={full} align={align}>
            {/* The server renders a minute earlier or later than the browser hydrates. */}
            <time dateTime={timestamp} suppressHydrationWarning className={className}>
                {formatRelative(date, now)}
            </time>
        </Tooltip>
    );
}

export function formatRelative(date: Date, now: number): string {
    const elapsed = now - date.getTime();

    if (elapsed < MINUTE) {
        return t('dates.just_now');
    }
    if (elapsed < HOUR) {
        return relative.format(-Math.floor(elapsed / MINUTE), 'minute');
    }
    if (elapsed < DAY) {
        return relative.format(-Math.floor(elapsed / HOUR), 'hour');
    }
    if (elapsed < 7 * DAY) {
        return relativeDays.format(-Math.floor(elapsed / DAY), 'day');
    }

    const sameYear = date.getFullYear() === new Date(now).getFullYear();

    return (sameYear ? shortDate : shortDateWithYear).format(date);
}

// One clock for every timestamp on the page, ticking once a minute while any is shown.
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(listener: () => void) {
    listeners.add(listener);
    timer ??= setInterval(() => listeners.forEach((each) => each()), 20_000);

    return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
            clearInterval(timer);
            timer = undefined;
        }
    };
}

function useMinute(): number {
    return useSyncExternalStore(
        subscribe,
        () => Math.floor(Date.now() / MINUTE),
        () => Math.floor(Date.now() / MINUTE),
    );
}
