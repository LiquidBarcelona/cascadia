import { Form } from '@inertiajs/react';
import { useRef } from 'react';

import { compactInputClasses, errorClasses } from './ui/form';

interface Props {
    /** The `PUT` endpoint that takes `name`. */
    action: string;
    /** The error bag, also sent as `_form` so the server scopes its errors to this field. */
    errorBag: string;
    id: string;
    label: string;
    name: string;
    /** Extra classes for the field; they must not repeat a property `compactInputClasses` sets. */
    inputClassName?: string;
    className?: string;
    onDone: () => void;
}

/**
 * Renaming in place: Enter or leaving the field saves, Escape cancels, and
 * leaving it untouched just closes it. A failed save keeps the field open with
 * the error under it.
 */
export default function InlineNameForm({
    action,
    errorBag,
    id,
    label,
    name,
    inputClassName = '',
    className = '',
    onDone,
}: Props) {
    const settled = useRef(false);

    return (
        <Form
            action={action}
            method="put"
            errorBag={errorBag}
            options={{ preserveScroll: true }}
            onSubmit={() => {
                settled.current = true;
            }}
            onSuccess={onDone}
            onError={() => {
                settled.current = false;
            }}
            className={`flex min-w-0 flex-col ${className}`}
        >
            {({ errors }) => (
                <>
                    <input type="hidden" name="_form" value={errorBag} />
                    <label htmlFor={id} className="sr-only">
                        {label}
                    </label>
                    <input
                        id={id}
                        name="name"
                        defaultValue={name}
                        required
                        maxLength={255}
                        autoFocus
                        onFocus={(event) => event.currentTarget.select()}
                        onKeyDown={(event) => {
                            if (event.key === 'Escape') {
                                event.preventDefault();
                                event.stopPropagation();
                                settled.current = true;
                                onDone();
                            }
                        }}
                        onBlur={(event) => {
                            if (settled.current) {
                                return;
                            }
                            if (event.currentTarget.value.trim() === name) {
                                onDone();
                            } else {
                                event.currentTarget.form?.requestSubmit();
                            }
                        }}
                        className={`${compactInputClasses} ${inputClassName}`}
                    />
                    {errors.name && <p className={errorClasses}>{errors.name}</p>}
                </>
            )}
        </Form>
    );
}
