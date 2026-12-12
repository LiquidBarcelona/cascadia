import { CalendarX } from 'lucide-react';
import type { KeyboardEvent, ReactNode } from 'react';

import type { Card } from '../../types';
import DueDate, { dueOn, isoDate, localToday, toDate } from '../DueDate';
import { menuItemClasses } from '../ui/Menu';
import Popover, { type PopoverAlign, type PopoverTrigger } from '../ui/Popover';
import Calendar from './Calendar';
import { changeCard } from './changeCard';
import PropertyTrigger from './PropertyTrigger';

export default function CardDueDateEditor({ card, canEdit }: { card: Card; canEdit: boolean }) {
    const date = dueOn(card);

    if (!canEdit && !date) {
        return null;
    }

    const shown = date ? <DueDate card={card} /> : <span className="text-text-muted">Sin fecha</span>;

    return (
        <section aria-labelledby="card-due-title">
            <h3 id="card-due-title" className="text-sm font-medium text-text">
                Vencimiento
            </h3>
            {canEdit ? (
                <DueDatePicker
                    card={card}
                    trigger={(trigger) => (
                        <PropertyTrigger trigger={trigger} action="Cambiar la fecha de vencimiento">
                            {shown}
                        </PropertyTrigger>
                    )}
                />
            ) : (
                <div className="mt-1.5">{shown}</div>
            )}
        </section>
    );
}

/** Quick dates, a calendar and 'Quitar fecha', opened from whatever button the caller draws. */
export function DueDatePicker({
    card,
    trigger,
    align,
}: {
    card: Card;
    trigger: (trigger: PopoverTrigger) => ReactNode;
    align?: PopoverAlign;
}) {
    const date = dueOn(card);

    const choose = (day: string) => {
        if (day === date) {
            return;
        }
        changeCard(card, {
            method: 'put',
            url: `/cards/${card.id}/due-date`,
            data: { due_on: day },
            apply: (shown) => ({ ...shown, due_at: `${day}T00:00:00Z` }),
            failure: 'No se ha cambiado la fecha de vencimiento',
        });
    };

    const remove = () => {
        const dueAt = card.due_at;
        changeCard(card, {
            method: 'delete',
            url: `/cards/${card.id}/due-date`,
            apply: (shown) => ({ ...shown, due_at: null }),
            failure: 'No se ha quitado la fecha de vencimiento',
            undo: date
                ? {
                      message: 'Has quitado la fecha de vencimiento.',
                      change: {
                          method: 'put',
                          url: `/cards/${card.id}/due-date`,
                          data: { due_on: date },
                          apply: (shown) => ({ ...shown, due_at: dueAt }),
                          failure: 'No se ha vuelto a poner la fecha de vencimiento',
                      },
                  }
                : undefined,
        });
    };

    return (
        <Popover
            label="Fecha de vencimiento"
            width="w-72"
            align={align}
            trigger={trigger}
            onOpen={(panel) => panel.querySelector<HTMLElement>('[data-quick]')?.focus()}
            onKeyDown={walkQuickOptions}
        >
            {({ close }) => (
                <div className="flex flex-col">
                    <ul aria-label="Fechas rápidas" className="border-b border-border py-1">
                        {quickOptions().map(({ name, day }) => (
                            <li key={name}>
                                <button
                                    type="button"
                                    data-quick
                                    aria-pressed={day === date}
                                    onClick={() => {
                                        close();
                                        choose(day);
                                    }}
                                    className={menuItemClasses}
                                >
                                    <span className="flex-1">{name}</span>
                                    <span className="text-xs text-text-subtle">{shortDay(day)}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                    <div className="p-2">
                        <Calendar
                            // A new stored date opens its own month.
                            key={date ?? ''}
                            value={date}
                            onSelect={(day) => {
                                close();
                                choose(day);
                            }}
                        />
                    </div>
                    {date && (
                        <div className="border-t border-border py-1">
                            <button
                                type="button"
                                onClick={() => {
                                    close();
                                    remove();
                                }}
                                className={menuItemClasses}
                            >
                                <CalendarX aria-hidden="true" className="size-4 text-text-subtle" />
                                Quitar fecha
                            </button>
                        </div>
                    )}
                </div>
            )}
        </Popover>
    );
}

function quickOptions(): { name: string; day: string }[] {
    const today = toDate(localToday());
    // Monday is 1; on a Monday, the next one is a week away.
    const toMonday = (8 - today.getDay()) % 7 || 7;
    const later = (days: number) => isoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + days));

    return [
        { name: 'Hoy', day: later(0) },
        { name: 'Mañana', day: later(1) },
        { name: 'Próximo lunes', day: later(toMonday) },
        { name: 'En una semana', day: later(7) },
    ];
}

function shortDay(day: string): string {
    return toDate(day).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** Up and down walk the quick dates, as in a menu; the calendar has its own keys. */
function walkQuickOptions(event: KeyboardEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (!target.matches('[data-quick]') || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) {
        return;
    }

    event.preventDefault();
    const options = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-quick]')];
    const step = event.key === 'ArrowDown' ? 1 : -1;
    options[(options.indexOf(target) + step + options.length) % options.length].focus();
}
