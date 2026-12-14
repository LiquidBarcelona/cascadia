import { Link } from '@inertiajs/react';
import { CalendarDays } from 'lucide-react';

import { swatchOf } from '../components/board/backgrounds';
import { dueOn, formatShortDueDate, localToday } from '../components/DueDate';
import LabelBadge from '../components/LabelBadge';
import { t, type TranslationKey } from '../components/i18n';
import Badge from '../components/ui/Badge';
import AppLayout from '../layouts/AppLayout';
import type { Card } from '../types';

type Group = 'overdue' | 'today' | 'week' | 'later' | 'none';

const groups: { key: Group; title: TranslationKey }[] = [
    { key: 'overdue', title: 'home.my_tasks.groups.overdue' },
    { key: 'today', title: 'home.my_tasks.groups.today' },
    { key: 'week', title: 'home.my_tasks.groups.week' },
    { key: 'later', title: 'home.my_tasks.groups.later' },
    { key: 'none', title: 'home.my_tasks.groups.none' },
];

/** Which group a card falls in, by the browser's calendar; a week ends on Sunday. */
function groupOf(card: Card): Group {
    const date = dueOn(card);
    if (!date) {
        return 'none';
    }
    const today = localToday();
    if (date < today) {
        return 'overdue';
    }
    if (date === today) {
        return 'today';
    }

    return date <= localToday((7 - new Date().getDay()) % 7) ? 'week' : 'later';
}

export default function MyTasks({ cards }: { cards: Card[] }) {
    const grouped = groups
        .map((group) => ({ ...group, cards: cards.filter((card) => groupOf(card) === group.key) }))
        .filter((group) => group.cards.length > 0);

    return (
        <AppLayout>
            <h1 className="text-xl font-semibold tracking-tight">{t('home.my_tasks.title')}</h1>

            {cards.length === 0 ? (
                <p className="mt-10 text-sm text-text-muted">{t('home.my_tasks.empty')}</p>
            ) : (
                <div className="mt-5 space-y-6">
                    {grouped.map((group) => (
                        <section key={group.key} aria-labelledby={`group-${group.key}`}>
                            <h2
                                id={`group-${group.key}`}
                                className={`mb-2 flex items-center gap-2 text-sm font-semibold ${
                                    group.key === 'overdue' ? 'text-danger-text' : 'text-text-muted'
                                }`}
                            >
                                {t(group.title)}
                                <span className="text-xs font-normal text-text-subtle">{group.cards.length}</span>
                            </h2>
                            <ul className="divide-y divide-border rounded-lg border border-border bg-surface-raised">
                                {group.cards.map((card) => (
                                    <li key={card.id}>
                                        <TaskRow card={card} overdue={group.key === 'overdue'} />
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </div>
            )}
        </AppLayout>
    );
}

function TaskRow({ card, overdue }: { card: Card; overdue: boolean }) {
    const board = card.column?.board;
    const date = dueOn(card);
    // Round, not square: a bordered square at the start of a row reads as a checkbox.
    const dot = swatchOf(board?.background);

    return (
        <Link
            href={`/cards/${card.id}`}
            className="flex items-start gap-3 px-3 py-2.5 transition-colors hover:bg-surface-hover"
        >
            <span
                aria-hidden="true"
                style={dot.style}
                className={`mt-1.5 size-2.5 shrink-0 rounded-full border border-border ${dot.className}`}
            />
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1.5">
                <span className="min-w-0 flex-1 basis-56">
                    <span className="block text-sm font-medium">{card.title}</span>
                    <span className="mt-0.5 block truncate text-xs text-text-subtle">
                        {board?.name} · {card.column?.name}
                    </span>
                </span>
                {/* Labels and date travel together, so a narrow screen never strands the date on a line of its own. */}
                {((card.labels && card.labels.length > 0) || date) && (
                    <span className="flex flex-wrap items-center gap-1.5">
                        {card.labels?.map((label) => (
                            <LabelBadge key={label.id} label={label} />
                        ))}
                        {date && (
                            <Badge tone={overdue ? 'danger' : 'neutral'}>
                                <CalendarDays aria-hidden="true" className="size-3" />
                                <time dateTime={date}>{formatShortDueDate(date)}</time>
                            </Badge>
                        )}
                    </span>
                )}
            </span>
        </Link>
    );
}
