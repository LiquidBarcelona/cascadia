import { Form } from '@inertiajs/react';
import { Plus } from 'lucide-react';

import type { Board } from '../../types';
import Button from '../ui/Button';
import { compactInputClasses, errorClasses, labelClasses } from '../ui/form';

export default function NewColumnForm({ board }: { board: Board }) {
    return (
        <Form
            action={`/boards/${board.id}/columns`}
            method="post"
            errorBag="new-column"
            options={{ preserveScroll: true }}
            resetOnSuccess
            className="flex flex-col gap-2 rounded-lg border border-dashed border-border-strong p-2"
        >
            {({ errors, processing }) => (
                <>
                    <input type="hidden" name="_form" value="new-column" />
                    <label htmlFor="new-column-name" className={`${labelClasses} px-1`}>
                        Nueva columna
                    </label>
                    <input
                        id="new-column-name"
                        name="name"
                        required
                        maxLength={255}
                        placeholder="Nombre de la columna"
                        className={`${compactInputClasses} w-full`}
                    />
                    {errors.name && <p className={errorClasses}>{errors.name}</p>}
                    <Button type="submit" variant="ghost" size="sm" loading={processing} className="self-start">
                        <Plus aria-hidden="true" className="size-3.5" />
                        Añadir columna
                    </Button>
                </>
            )}
        </Form>
    );
}
