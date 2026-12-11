import { Form } from '@inertiajs/react';
import { Plus, X } from 'lucide-react';
import { useRef } from 'react';

import type { Column } from '../../types';
import Button from '../ui/Button';
import IconButton from '../ui/IconButton';
import { compactInputClasses, errorClasses } from '../ui/form';

interface Props {
    column: Column;
    open: boolean;
    onOpen: () => void;
    onClose: () => void;
}

/**
 * A quiet "Añadir tarjeta" at the foot of the column that opens a composer.
 * Enter adds the card and keeps the field open for the next one; Escape, or
 * leaving it empty, closes it.
 */
export default function NewCardForm({ column, open, onOpen, onClose }: Props) {
    const formName = `new-card-${column.id}`;
    const field = useRef<HTMLInputElement>(null);

    if (!open) {
        return (
            <Button variant="ghost" size="sm" onClick={onOpen} className="mt-1.5 self-start">
                <Plus aria-hidden="true" className="size-3.5" />
                Añadir tarjeta
            </Button>
        );
    }

    return (
        <Form
            action={`/columns/${column.id}/cards`}
            method="post"
            errorBag={formName}
            options={{ preserveScroll: true }}
            resetOnSuccess
            onSuccess={() => field.current?.focus()}
            onKeyDown={(event) => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    onClose();
                }
            }}
            onBlur={(event) => {
                const leaving = !event.currentTarget.contains(event.relatedTarget);
                if (leaving && field.current?.value.trim() === '') {
                    onClose();
                }
            }}
            className="mt-2 flex flex-col gap-1.5"
        >
            {({ errors, processing }) => (
                <>
                    <input type="hidden" name="_form" value={formName} />
                    <label htmlFor={`${formName}-title`} className="sr-only">
                        Título de la nueva tarjeta en {column.name}
                    </label>
                    <input
                        ref={field}
                        id={`${formName}-title`}
                        name="title"
                        required
                        maxLength={255}
                        autoFocus
                        placeholder="Título de la tarjeta…"
                        className={`${compactInputClasses} w-full`}
                    />
                    {errors.title && <p className={errorClasses}>{errors.title}</p>}
                    <div className="flex items-center gap-1">
                        <Button type="submit" variant="primary" size="sm" loading={processing}>
                            Añadir
                        </Button>
                        <IconButton label="Cerrar" size="sm" onClick={onClose}>
                            <X aria-hidden="true" className="size-4" />
                        </IconButton>
                    </div>
                </>
            )}
        </Form>
    );
}
