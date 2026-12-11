import { Form, Link } from '@inertiajs/react';

import type { Card, Label } from '../../types';
import LabelBadge from '../LabelBadge';
import CardLabels, { labelsOf } from './CardLabels';

export default function CardLabelsEditor({ card, labels, canEdit }: { card: Card; labels: Label[]; canEdit: boolean }) {
    const onCard = labelsOf(card, labels);
    const available = labels.filter((label) => !onCard.includes(label));

    if (!canEdit) {
        return onCard.length > 0 ? (
            <div className="mt-2">
                <CardLabels card={card} labels={labels} />
            </div>
        ) : null;
    }

    return (
        <section aria-labelledby="card-labels-title" className="mt-2">
            <h3 id="card-labels-title" className="text-sm font-medium">
                Etiquetas
            </h3>
            {onCard.length > 0 && (
                <ul className="mt-1 flex flex-wrap gap-2">
                    {onCard.map((label) => (
                        <li key={label.id} className="flex items-center gap-1">
                            <LabelBadge label={label} />
                            <Link
                                href={`/cards/${card.id}/labels/${label.id}`}
                                method="delete"
                                as="button"
                                preserveScroll
                                aria-label={`Quitar la etiqueta ${label.name}`}
                                className="rounded px-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                            >
                                ✕
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
            {labels.length === 0 ? (
                <p className="mt-1 text-sm text-zinc-600">Este tablero todavía no tiene etiquetas.</p>
            ) : (
                available.length > 0 && (
                    <Form
                        action={`/cards/${card.id}/labels`}
                        method="post"
                        options={{ preserveScroll: true }}
                        className="mt-2 flex items-center gap-2"
                    >
                        {({ errors, processing }) => (
                            <>
                                <label htmlFor="card-label-id" className="sr-only">
                                    Etiqueta para añadir
                                </label>
                                <select
                                    id="card-label-id"
                                    name="label_id"
                                    className="rounded-md border border-zinc-300 px-2 py-1 text-sm"
                                >
                                    {available.map((label) => (
                                        <option key={label.id} value={label.id}>
                                            {label.name}
                                        </option>
                                    ))}
                                </select>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="rounded-md border border-zinc-300 px-3 py-1 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
                                >
                                    Añadir etiqueta
                                </button>
                                {errors.label_id && <p className="text-sm text-red-600">{errors.label_id}</p>}
                            </>
                        )}
                    </Form>
                )
            )}
        </section>
    );
}
