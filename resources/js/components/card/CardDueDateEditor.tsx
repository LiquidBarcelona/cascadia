import { Form, Link } from '@inertiajs/react';

import type { Card } from '../../types';
import DueDate, { dueOn } from '../DueDate';

export default function CardDueDateEditor({ card, canEdit }: { card: Card; canEdit: boolean }) {
    const date = dueOn(card);

    if (!canEdit && !date) {
        return null;
    }

    return (
        <section aria-labelledby="card-due-title" className="mt-4">
            <h3 id="card-due-title" className="text-sm font-medium">
                Vencimiento
            </h3>
            {date && (
                <div className="mt-1">
                    <DueDate card={card} />
                </div>
            )}
            {canEdit && (
                <Form
                    // The stored date changed, here or over Reverb: remount so the field shows it.
                    key={date ?? ''}
                    action={`/cards/${card.id}/due-date`}
                    method="put"
                    options={{ preserveScroll: true }}
                    className="mt-2 flex flex-wrap items-center gap-2"
                >
                    {({ errors, processing }) => (
                        <>
                            <label htmlFor="card-due-on" className="sr-only">
                                Fecha de vencimiento
                            </label>
                            <input
                                id="card-due-on"
                                type="date"
                                name="due_on"
                                defaultValue={date ?? ''}
                                required
                                className="rounded-md border border-zinc-300 px-2 py-1 text-sm"
                            />
                            <button
                                type="submit"
                                disabled={processing}
                                className="rounded-md border border-zinc-300 px-3 py-1 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
                            >
                                Guardar fecha
                            </button>
                            {date && (
                                <Link
                                    href={`/cards/${card.id}/due-date`}
                                    method="delete"
                                    as="button"
                                    preserveScroll
                                    className="px-2 py-1 text-sm text-zinc-600 hover:text-zinc-900"
                                >
                                    Quitar fecha
                                </Link>
                            )}
                            {errors.due_on && <p className="w-full text-sm text-red-600">{errors.due_on}</p>}
                        </>
                    )}
                </Form>
            )}
        </section>
    );
}
