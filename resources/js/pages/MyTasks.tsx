import { Link } from '@inertiajs/react';

import DueDate from '../components/DueDate';
import LabelBadge from '../components/LabelBadge';
import AppLayout from '../layouts/AppLayout';
import type { Card } from '../types';

export default function MyTasks({ cards }: { cards: Card[] }) {
    return (
        <AppLayout>
            <h1 className="text-xl font-semibold tracking-tight">Mis tareas</h1>

            {cards.length === 0 ? (
                <p className="mt-10 text-sm text-text-muted">No tienes tarjetas asignadas.</p>
            ) : (
                <ul className="mt-5 divide-y divide-border rounded-lg border border-border bg-surface-raised">
                    {cards.map((card) => (
                        <li key={card.id}>
                            <Link
                                href={`/cards/${card.id}`}
                                className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3 py-2.5
                                    transition-colors hover:bg-surface-hover"
                            >
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-medium">{card.title}</p>
                                    <p className="mt-0.5 text-xs text-text-subtle">
                                        {card.column?.board?.name} · {card.column?.name}
                                    </p>
                                </div>
                                {card.labels && card.labels.length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                        {card.labels.map((label) => (
                                            <LabelBadge key={label.id} label={label} />
                                        ))}
                                    </div>
                                )}
                                <DueDate card={card} />
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </AppLayout>
    );
}
