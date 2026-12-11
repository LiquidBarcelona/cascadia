import { Form } from '@inertiajs/react';

import type { Board } from '../../types';

export default function NewColumnForm({ board }: { board: Board }) {
    return (
        <Form
            action={`/boards/${board.id}/columns`}
            method="post"
            errorBag="new-column"
            options={{ preserveScroll: true }}
            resetOnSuccess
            className="flex flex-col gap-2 rounded-lg border border-dashed border-zinc-300 p-3"
        >
            {({ errors, processing }) => (
                <>
                    <input type="hidden" name="_form" value="new-column" />
                    <label htmlFor="new-column-name" className="text-sm font-medium">
                        Nueva columna
                    </label>
                    <input
                        id="new-column-name"
                        name="name"
                        required
                        maxLength={255}
                        placeholder="Nombre de la columna"
                        className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm"
                    />
                    {errors.name && <p className="text-sm text-red-600">{errors.name}</p>}
                    <button
                        type="submit"
                        disabled={processing}
                        className="self-start rounded-md bg-zinc-900 px-3 py-1 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                    >
                        Añadir columna
                    </button>
                </>
            )}
        </Form>
    );
}
