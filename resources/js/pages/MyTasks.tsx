import { Link } from '@inertiajs/react';

import DueDate from '../components/DueDate';
import LabelBadge from '../components/LabelBadge';
import AppLayout from '../layouts/AppLayout';
import type { Card } from '../types';

export default function MyTasks({ cards }: { cards: Card[] }) {
    return (
        <AppLayout>
            <h1 className="text-2xl font-semibold">Mis tareas</h1>

            {cards.length === 0 ? (
                <p className="mt-6 text-zinc-600">No tienes tarjetas asignadas.</p>
            ) : (
                <ul className="mt-6 divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
                    {cards.map((card) => (
                        <li key={card.id}>
                            <Link
                                href={`/cards/${card.id}`}
                                className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 hover:bg-zinc-50"
                            >
                                <div className="min-w-0 flex-1">
                                    <p className="font-medium">{card.title}</p>
                                    <p className="mt-0.5 text-sm text-zinc-600">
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
