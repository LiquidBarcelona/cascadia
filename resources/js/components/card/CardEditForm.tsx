import { Form } from '@inertiajs/react';
import { Check } from 'lucide-react';
import { useState } from 'react';

import Button from '../ui/Button';
import { errorClasses, inputClasses, labelClasses } from '../ui/form';
import type { Card } from '../../types';

export default function CardEditForm({ card }: { card: Card }) {
    const stored = { title: card.title, description: card.description ?? '' };
    const [draft, setDraft] = useState(stored);
    const [shown, setShown] = useState(stored);

    // The stored card changed, here or over Reverb: show its new text instead of the old draft.
    if (shown.title !== stored.title || shown.description !== stored.description) {
        setShown(stored);
        setDraft(stored);
    }

    return (
        <Form
            action={`/cards/${card.id}`}
            method="put"
            options={{ preserveScroll: true }}
            className="mt-5 flex flex-col gap-1.5 border-t border-border pt-4"
        >
            {({ errors, processing, recentlySuccessful }) => (
                <>
                    <label htmlFor="card-title-input" className={labelClasses}>
                        Título
                    </label>
                    <input
                        id="card-title-input"
                        name="title"
                        value={draft.title}
                        onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                        required
                        maxLength={255}
                        className={`${inputClasses} w-full`}
                    />
                    {errors.title && <p className={errorClasses}>{errors.title}</p>}
                    <label htmlFor="card-description" className={`${labelClasses} mt-2`}>
                        Descripción
                    </label>
                    <textarea
                        id="card-description"
                        name="description"
                        value={draft.description}
                        onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                        rows={6}
                        maxLength={10000}
                        className={`${inputClasses} w-full`}
                    />
                    {errors.description && <p className={errorClasses}>{errors.description}</p>}
                    <div className="mt-2 flex items-center gap-3">
                        <Button type="submit" variant="primary" size="sm" loading={processing}>
                            Guardar
                        </Button>
                        {recentlySuccessful && (
                            <p className="flex items-center gap-1 text-sm text-success-text">
                                <Check aria-hidden="true" className="size-3.5" />
                                Guardado.
                            </p>
                        )}
                    </div>
                </>
            )}
        </Form>
    );
}
