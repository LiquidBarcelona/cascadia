import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';

import { isoDate, localToday, toDate } from '../DueDate';
import { intlLocale, t } from '../i18n';
import IconButton from '../ui/IconButton';

/** Days to add for each key, as in the WAI-ARIA date picker grid. */
const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

interface Props {
    /** The chosen day, 'YYYY-MM-DD'. */
    value: string | null;
    onSelect: (date: string) => void;
}

/**
 * A month grid on table markup. Only one day is in the Tab order; the arrow
 * keys walk days and weeks, Home and End the week, Page Up and Page Down the
 * months, and Enter or Space picks the day.
 */
export default function Calendar({ value, onSelect }: Props) {
    const [focused, setFocused] = useState(value ?? localToday());
    const moved = useRef(false);
    const grid = useRef<HTMLTableElement>(null);
    const titleId = useId();

    useEffect(() => {
        // Only a key moves the focus: a re-render must not steal it from the search field or a button.
        if (moved.current) {
            moved.current = false;
            grid.current?.querySelector<HTMLButtonElement>(`[data-date="${focused}"]`)?.focus();
        }
    }, [focused]);

    const day = toDate(focused);
    const year = day.getFullYear();
    const month = day.getMonth();
    const today = localToday();
    const weekdays = weekdayNames();

    const goTo = (date: Date, byKey: boolean) => {
        moved.current = byKey;
        setFocused(isoDate(date));
    };

    const shiftMonths = (months: number, byKey = false) => {
        const target = new Date(year, month + months, 1);
        // 31 March plus one month is 30 April, not 1 May.
        const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
        goTo(new Date(target.getFullYear(), target.getMonth(), Math.min(day.getDate(), last)), byKey);
    };

    const onKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
        const weekday = (day.getDay() + 6) % 7;
        let target: Date | null = null;

        if (event.key in STEPS) {
            target = new Date(year, month, day.getDate() + STEPS[event.key]);
        } else if (event.key === 'Home') {
            target = new Date(year, month, day.getDate() - weekday);
        } else if (event.key === 'End') {
            target = new Date(year, month, day.getDate() + 6 - weekday);
        } else if (event.key === 'PageUp' || event.key === 'PageDown') {
            event.preventDefault();
            shiftMonths(event.key === 'PageUp' ? -1 : 1, true);
            return;
        }

        if (target) {
            event.preventDefault();
            goTo(target, true);
        }
    };

    return (
        <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
                <IconButton
                    label={t('card.calendar.previous_month')}
                    size="sm"
                    align="start"
                    onClick={() => shiftMonths(-1)}
                >
                    <ChevronLeft aria-hidden="true" className="size-4" />
                </IconButton>
                <h4 id={titleId} aria-live="polite" className="text-sm font-medium text-text first-letter:uppercase">
                    {day.toLocaleDateString(intlLocale(), { month: 'long', year: 'numeric' })}
                </h4>
                <IconButton label={t('card.calendar.next_month')} size="sm" align="end" onClick={() => shiftMonths(1)}>
                    <ChevronRight aria-hidden="true" className="size-4" />
                </IconButton>
            </div>
            <table ref={grid} role="grid" aria-labelledby={titleId} onKeyDown={onKeyDown} className="w-full">
                <thead>
                    <tr>
                        {weekdays.map(([short, long]) => (
                            <th
                                key={long}
                                scope="col"
                                abbr={long}
                                className="pb-1 text-center text-xs font-medium text-text-subtle"
                            >
                                {short}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {weeksOf(year, month).map((week) => (
                        <tr key={isoDate(week[0])}>
                            {week.map((date) => {
                                const iso = isoDate(date);
                                const inMonth = date.getMonth() === month;
                                const selected = iso === value;

                                return (
                                    <td key={iso} role="gridcell" aria-selected={selected} className="p-0 text-center">
                                        <button
                                            type="button"
                                            data-date={iso}
                                            tabIndex={iso === focused ? 0 : -1}
                                            aria-label={date.toLocaleDateString(intlLocale(), {
                                                weekday: 'long',
                                                day: 'numeric',
                                                month: 'long',
                                                year: 'numeric',
                                            })}
                                            aria-current={iso === today ? 'date' : undefined}
                                            onClick={() => {
                                                setFocused(iso);
                                                onSelect(iso);
                                            }}
                                            className={`size-8 cursor-pointer rounded-md text-sm tabular-nums
                                                transition-colors ${dayClasses(selected, inMonth, iso === today)}`}
                                        >
                                            {date.getDate()}
                                        </button>
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

/** Monday to Sunday, each as its initial and its full name. */
function weekdayNames(): [string, string][] {
    const narrow = new Intl.DateTimeFormat(intlLocale(), { weekday: 'narrow' });
    const long = new Intl.DateTimeFormat(intlLocale(), { weekday: 'long' });

    // 1 January 2024 was a Monday.
    return Array.from({ length: 7 }, (_, offset) => {
        const date = new Date(2024, 0, 1 + offset);

        return [narrow.format(date), long.format(date)];
    });
}

function dayClasses(selected: boolean, inMonth: boolean, today: boolean): string {
    if (selected) {
        return 'bg-accent font-semibold text-text-on-accent hover:bg-accent-hover';
    }
    const tone = inMonth ? 'text-text' : 'text-text-subtle';

    return `${tone} hover:bg-surface-hover ${today ? 'font-semibold underline underline-offset-4' : ''}`;
}

/** The weeks that touch the month, Monday first, with the neighbours' days filling the edges. */
function weeksOf(year: number, month: number): Date[][] {
    const first = new Date(year, month, 1);
    const start = new Date(year, month, 1 - ((first.getDay() + 6) % 7));
    const weeks: Date[][] = [];

    for (let cursor = start; cursor.getMonth() === month || weeks.length === 0 || cursor < first;) {
        const week = Array.from(
            { length: 7 },
            (_, offset) => new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + offset),
        );
        weeks.push(week);
        cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 7);
    }

    return weeks;
}
