import { Form, Link } from '@inertiajs/react';

import type { Card } from '../../types';
import DueDate, { dueOn } from '../DueDate';
import Button from '../ui/Button';
import { compactInputClasses, errorClasses } from '../ui/form';

export default function CardDueDateEditor({ card, canEdit }: { card: Card; canEdit: boolean }) {
    const date = dueOn(card);

    if (!canEdit && !date) {
        return null;
    }

    return (
        <section aria-labelledby="card-due-title" className="mt-4">
            <h3 id="card-due-title" className="text-sm font-medium text-text">
                Vencimiento
            </h3>
            {date && (
                <div className="mt-1.5">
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
                    className="mt-2 flex flex-wrap items-center gap-1.5"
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
                                className={compactInputClasses}
                            />
                            <Button type="submit" size="sm" loading={processing}>
                                Guardar fecha
                            </Button>
                            {date && (
                                <Link
                                    href={`/cards/${card.id}/due-date`}
                                    method="delete"
                                    as="button"
                                    preserveScroll
                                    className="rounded-md px-2 py-1 text-sm font-medium text-text-muted
                                        transition-colors hover:bg-surface-hover hover:text-text"
                                >
                                    Quitar fecha
                                </Link>
                            )}
                            {errors.due_on && <p className={`w-full ${errorClasses}`}>{errors.due_on}</p>}
                        </>
                    )}
                </Form>
            )}
        </section>
    );
}
