import { Form } from '@inertiajs/react';
import { Plus } from 'lucide-react';

import type { Column } from '../../types';
import Button from '../ui/Button';
import { compactInputClasses, errorClasses } from '../ui/form';

export default function NewCardForm({ column }: { column: Column }) {
    const formName = `new-card-${column.id}`;

    return (
        <Form
            action={`/columns/${column.id}/cards`}
            method="post"
            errorBag={formName}
            options={{ preserveScroll: true }}
            resetOnSuccess
            className="mt-2 flex flex-col gap-1.5"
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
                        className={`${compactInputClasses} w-full`}
                    />
                    {errors.title && <p className={errorClasses}>{errors.title}</p>}
                    <Button type="submit" variant="ghost" size="sm" loading={processing} className="self-start">
                        <Plus aria-hidden="true" className="size-3.5" />
                        Añadir tarjeta
                    </Button>
                </>
            )}
        </Form>
    );
}
