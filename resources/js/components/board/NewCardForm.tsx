import { Form } from '@inertiajs/react';

import type { Column } from '../../types';

export default function NewCardForm({ column }: { column: Column }) {
    const formName = `new-card-${column.id}`;

    return (
        <Form
            action={`/columns/${column.id}/cards`}
            method="post"
            errorBag={formName}
            options={{ preserveScroll: true }}
            resetOnSuccess
            className="mt-3 flex flex-col gap-2"
        >
            {({ errors, processing }) => (
                <>
                    <input type="hidden" name="_form" value={formName} />
                    <label htmlFor={`${formName}-title`} className="sr-only">
                        Título de la nueva tarjeta en {column.name}
                    </label>
                    <input
                        id={`${formName}-title`}
                        name="title"
                        required
                        maxLength={255}
                        placeholder="Añadir una tarjeta…"
                        className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm"
                    />
                    {errors.title && <p className="text-sm text-red-600">{errors.title}</p>}
                    <button
                        type="submit"
                        disabled={processing}
                        className="self-start rounded-md bg-zinc-900 px-3 py-1 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                    >
                        Añadir tarjeta
                    </button>
                </>
            )}
        </Form>
    );
}
