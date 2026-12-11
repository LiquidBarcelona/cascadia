import { Form } from '@inertiajs/react';
import { useState } from 'react';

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
            className="mt-4 flex flex-col gap-3"
        >
            {({ errors, processing, recentlySuccessful }) => (
                <>
                    <label htmlFor="card-title-input" className="text-sm font-medium">
                        Título
                    </label>
                    <input
                        id="card-title-input"
                        name="title"
                        value={draft.title}
                        onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                        required
                        maxLength={255}
                        className="rounded-md border border-zinc-300 px-2 py-1"
                    />
                    {errors.title && <p className="text-sm text-red-600">{errors.title}</p>}
                    <label htmlFor="card-description" className="text-sm font-medium">
                        Descripción
                    </label>
                    <textarea
                        id="card-description"
                        name="description"
                        value={draft.description}
                        onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                        rows={6}
                        maxLength={10000}
                        className="rounded-md border border-zinc-300 px-2 py-1"
                    />
                    {errors.description && <p className="text-sm text-red-600">{errors.description}</p>}
                    <div className="flex items-center gap-3">
                        <button
                            type="submit"
                            disabled={processing}
                            className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                        >
                            Guardar
                        </button>
                        {recentlySuccessful && <p className="text-sm text-zinc-600">Guardado.</p>}
                    </div>
                </>
            )}
        </Form>
    );
}
